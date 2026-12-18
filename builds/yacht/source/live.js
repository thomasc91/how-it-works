import { iso, sideRing } from "anatomy/iso-kit.mjs";
import * as M from "./model.mjs";
import { Mesh, hullMesh, movingMesh } from "./boat.mjs";
import { createScene, LOOKS } from "./gl.mjs";
import { U, L, W, H, FANS } from "./scene.mjs";

const { P, camera } = DATA;
const { DEG, KN, WIND_FROM: FROM, clamp, ramp, wrap } = M;
const $ = (q) => document.querySelector(q);
const stage = $(".sb-stage"), canvas = $(".sb-sea"), readout = $("[data-readout]");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const PACE = 1.5;              // the figure runs at one and a half times real time
const DT = PACE / 60;
const at = (x, y, z) => iso([x * U, y * U, z * U], P);
const pathOf = (pts, close) => pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("") + (close ? "Z" : "");

const scene = createScene(canvas, camera, hullMesh());
if (!scene) stage.dataset.flat = "";
const moving = new Mesh();

const s = M.start(FROM + M.CLOSE);
const look = { t: 0, flap: 0, crew: -1 };
const ui = { mode: "tour", tws: 12, keel: 1, forces: true, side: -1, leg: 0, legs: 0, part: 0, target: FROM + M.CLOSE, playing: !still.matches, visible: true };
const gain = { tws: 12 * KN, show: 1 };

// ---- The helmsman -------------------------------------------------------
const PARTS = [["upwind", 4], ["reach", 1], ["downwind", 3]];
const course = () => (ui.mode === "tour" ? PARTS[ui.part][0] : ui.mode);
function helm(dt) {
  ui.leg += dt;
  const c = course();
  if (c === "manual") return;
  const aim = { upwind: M.CLOSE, reach: 90 * DEG, downwind: M.DOWN, into: 0 }[c];
  ui.target = wrap(FROM - ui.side * aim);
  const there = Math.abs(wrap(ui.target - s.heading)) < 0.12;
  if (!there) ui.leg = Math.min(ui.leg, 3);
  const long = { upwind: 15, reach: 17, downwind: 18, into: 1e9 }[c];
  if (ui.leg < long) return;
  if (ui.mode === "tour" && ++ui.legs >= PARTS[ui.part][1]) { ui.legs = 0; ui.part = (ui.part + 1) % PARTS.length; ui.leg = 0; return; }
  if (c === "reach") return;
  ui.side = -ui.side; ui.leg = 0;
}

// ---- Wind streaks: air moving over the water, bent by the sails ---------
const PUFFS = 80, TAIL = 13;
const puffs = Array.from({ length: PUFFS }, () => ({ life: -1 }));
const rand = (a, b) => a + Math.random() * (b - a);
function launch(p, anywhere) {
  const edge = !anywhere && Math.random() < 0.55;
  p.x = s.x + rand(-L, L); p.y = s.y + (edge ? -L + rand(0, 2) : rand(-L, L * 0.8)); p.z = rand(1.6, 13.5); p.life = 0; p.span = rand(1.6, 3.4); p.clock = 0;
  p.tail = Array.from({ length: TAIL }, () => [p.x, p.y]);
}
puffs.forEach((p) => launch(p, true));
function blow(dt) {
  const f = s.forces; if (!f) return;
  const c = Math.cos(s.heading), n = Math.sin(s.heading);
  const lead = s.gennaker > 0.4 ? 3.6 : 2.2, boom = s.boom;
  const cores = [[lead, -Math.sin(boom) * 1.8, 1], [-1.2, -Math.sin(boom) * 2.2, 0.9]].map(([x, y, w]) => [s.x + x * c - y * n, s.y + x * n + y * c, w]);
  const spin = -0.85 * f.cl * f.aws * s.power;
  const wx = -Math.cos(FROM) * gain.tws, wy = -Math.sin(FROM) * gain.tws;
  for (const p of puffs) {
    let vx = wx, vy = wy;
    const reach = 1 - ramp(9, 15, p.z);
    for (const [x, y, w] of cores) { const rx = p.x - x, ry = p.y - y, k = (spin * w * reach) / (rx * rx + ry * ry + 3.2); vx += -ry * k; vy += rx * k; }
    p.x += vx * dt; p.y += vy * dt; p.life += dt; p.clock += dt;
    if (p.clock > 0.05) { p.clock = 0; p.tail.pop(); p.tail.unshift([p.x, p.y]); }
    const rx = p.x - s.x, ry = p.y - s.y;
    if (p.life > p.span || Math.abs(rx) > L + 1 || Math.abs(ry) > L + 3) launch(p);
  }
}
const streaks = [];
function layStreaks() {
  streaks.length = 0;
  for (const p of puffs) {
    const own = ramp(0, 0.5, p.life) * (1 - ramp(p.span - 0.6, p.span, p.life)) * 0.62;
    const pts = [[p.x, p.y], ...p.tail].map(([x, y]) => [x - s.x, y - s.y]);
    const fade = pts.map(([x, y], i) => own * (1 - i / TAIL) * (1 - ramp(L - 2.5, L - 0.2, Math.max(Math.abs(x), Math.abs(y)))));
    for (let i = 0; i + 1 < pts.length; i++) {
      if (fade[i] < 0.01 && fade[i + 1] < 0.01) continue;
      const a = pts[i], b = pts[i + 1];
      for (const [side, end] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) streaks.push(a[0], a[1], p.z, b[0], b[1], p.z, side, end, fade[i], fade[i + 1]);
    }
  }
  return streaks;
}

// ---- Ripples the wind raises, travelling with it ------------------------
const RIPPLES = [[1.95, -18, 1.95], [1.8, 17, 1.95], [1.55, -5, 1.1], [2.7, 5, 1.1], [4.0, -9, 0.75], [1.25, 24, 0.6], [1.35, -27, 0.6], [0.95, 6, 0.3]].map(([len, turn, size], i) => {
  const k = (2 * Math.PI) / len, a = FROM + Math.PI + turn * DEG;
  return { kx: Math.cos(a) * k, ky: Math.sin(a) * k, w: Math.sqrt(9.81 * k), A: (size * 0.105) / (k * k), at: i * 1.7 };
});
const waves = new Float32Array(32);
function rollWaves() { RIPPLES.forEach((r, i) => waves.set([r.kx, r.ky, r.A, (r.kx * s.x + r.ky * s.y - r.w * s.t + r.at) % (2 * Math.PI)], i * 4)); return waves; }

// ---- Arrows, fans, chart ------------------------------------------------
function rotation() {
  const c = Math.cos(s.heading), n = Math.sin(s.heading), h = Math.cos(s.heel), k = Math.sin(s.heel);
  const pitch = 0.012 * Math.sin(s.t * 1.7) - 0.004 * Math.abs(s.u);
  const f = [c, n, pitch], r = [-n * h, c * h, -k], u = [-n * k - c * pitch, c * k - n * pitch, h];
  return new Float32Array([...f, ...r, ...u]);
}
const lift = () => -0.03 + 0.035 * Math.sin(s.t * 1.3);
const arrows = Object.fromEntries(["sail", "keel", "drive"].map((k) => [k, $(`[data-arrow="${k}"]`)]));
function arrow(node, from, vec, size) {
  const len = Math.hypot(vec[0], vec[1]);
  const show = clamp((len - 0.35) / 0.5, 0, 1) * gain.show;
  node.style.opacity = show.toFixed(2);
  if (!show) return;
  const d = [vec[0] / len, vec[1] / len], o = [-d[1], d[0]], head = Math.min(1.25 * size, len * 0.6), a = 0.17 * size, b = 0.52 * size;
  const q = (along, across) => at(from[0] + d[0] * along + o[0] * across, from[1] + d[1] * along + o[1] * across, from[2]);
  const ring = pathOf([q(0, -a), q(len - head, -a), q(len - head, -b), q(len, 0), q(len - head, b), q(len - head, a), q(0, a)], true);
  for (const p of node.children) p.setAttribute("d", ring);
}
const shown = { sail: [0, 0], keel: [0, 0], drive: 0 };
function drawArrows(R, dt) {
  const f = s.forces; if (!f) return;
  const ease = 1 - Math.exp(-dt * 5), c = Math.cos(s.heading), n = Math.sin(s.heading);
  const scale = 1.25 / 1000;
  const turn = ([x, y]) => [(x * c - y * n) * scale, (x * n + y * c) * scale];
  const go = (now, to) => [now[0] + (to[0] - now[0]) * ease, now[1] + (to[1] - now[1]) * ease];
  shown.sail = go(shown.sail, turn(f.sail)); shown.keel = go(shown.keel, turn(f.keel)); shown.drive += (f.drive * scale - shown.drive) * ease;
  const local = (x, y, z) => [0, 1, 2].map((k) => R[k] * x + R[3 + k] * y + R[6 + k] * z);
  arrow(arrows.sail, local(0.1, -Math.sin(s.boom) * 1.6, 6.6), shown.sail, 1.25);
  arrow(arrows.keel, local(0.2, 0, -1.7), shown.keel, 1.15);
  arrow(arrows.drive, local(6.6, 0, 1.0), [c * shown.drive, n * shown.drive], 1.25);
}

const fans = [...document.querySelectorAll("[data-fan]")];
let spin = 0;
function drawFans(dt) {
  spin += dt * gain.tws * 1.6;
  fans.forEach((node, i) => {
    const cx = FANS.xs[i], a0 = spin + i * 0.7; let d = "";
    for (let k = 0; k < 5; k++) {
      const a = a0 + (k * Math.PI * 2) / 5, r = FANS.r * 0.9;
      const q = (rr, b) => at(cx + Math.cos(a + b) * rr, FANS.y + 0.05, FANS.z + Math.sin(a + b) * rr);
      d += pathOf([q(0.34, -0.3), q(r * 0.6, -0.1), q(r, 0.02), q(r, 0.42), q(r * 0.62, 0.5), q(0.34, 0.5)], true);
    }
    node.setAttribute("d", d);
  });
}

const trail = [];
const chart = { line: $("[data-track]"), boat: $("[data-here]"), grid: $("#sb-grid"), wake: 0 };
function drawChart() {
  const K = 0.62, cx = 110, cy = 84;
  chart.line.setAttribute("d", pathOf([...trail, [s.x, s.y]].map(([x, y]) => [cx + (x - s.x) * K, cy + (y - s.y) * K])));
  chart.boat.setAttribute("transform", `translate(${cx} ${cy}) rotate(${(s.heading / DEG + 90).toFixed(1)})`);
  chart.grid.setAttribute("patternTransform", `translate(${(cx - s.x * K) % 20} ${(cy - s.y * K) % 20})`);
}

// ---- Words --------------------------------------------------------------
const SAY = {
  tack: ["Tacking", "The bow swings through the wind, the sails flap across, and the crew move to the other side. The boat coasts through on its momentum."],
  gybe: ["Gybing", "The stern swings through the wind and the sails cross to the other side."],
  up: ["Sailing upwind", "The wind bends around the sails the way it bends around an aeroplane wing. That pulls the boat mostly sideways and a little forwards. The keel is a second wing under the water, and it cancels the sideways pull, so the forward part is what moves the boat. It can't aim straight at the wind, so it zigzags."],
  reach: ["Sailing across the wind", "With the wind from the side, more of the sails' pull points forwards and less of it tips the boat over. This is close to the fastest way to sail."],
  down: ["Sailing with the wind", "The big gennaker replaces the jib. The boat still zigzags at an angle, because that keeps the wind flowing across the sails and keeps its speed up."],
  run: ["Straight downwind", "Now the sails work like a parachute and the wind just pushes. The faster the boat goes, the less wind it feels, so it can't outrun the wind this way."],
  stuck: ["Straight into the wind", "The sails flap like flags and make almost no force, so the boat stops and then drifts backwards. To get moving again it has to turn away from the wind."],
  pinch: ["Too close to the wind", "The sails are starting to flap and the boat is losing speed. Turning a few degrees away fills them again, and the boat gains ground upwind faster."],
  slip: ["No keel", "The sails still pull sideways, but there is hardly anything under the water to stop it. The boat slides sideways and makes far less progress into the wind."],
};
const head = $("[data-say-head]"), text = $("[data-say]"), stats = { speed: $("[data-speed]"), angle: $("[data-angle]"), made: $("[data-made]"), word: $("[data-made-word]"), slip: $("[data-slip]") };
let said = "", pending = "", since = 0;
function words(dt) {
  const f = s.forces; if (!f) return;
  const off = Math.abs(f.twa) / DEG, turning = Math.abs(wrap(ui.target - s.heading)) > 0.5;
  const before = Math.sign(f.twa), after = Math.sign(M.twaOf(ui.target));
  let key = off < 24 ? "stuck" : off < 36 ? "pinch" : off < 66 ? "up" : off < 118 ? "reach" : off < 164 ? "down" : "run";
  if (turning && before !== after && course() !== "into" && Math.abs(M.twaOf(ui.target)) > 0.6) key = off < 80 ? "tack" : off > 115 ? "gybe" : key;
  else if (course() !== "manual" && course() !== "into" && off < 40) key = said || "up";
  if (s.keel < 0.4 && off >= 36 && off < 118 && key !== "tack") key = "slip";
  if (key !== pending) { pending = key; since = 0; } else since += dt;
  if (pending !== said && (since > 0.25 || !said)) { said = pending; head.textContent = SAY[said][0]; text.textContent = SAY[said][1]; }
  const kn = Math.hypot(s.u, s.v) / KN, made = f.vmg / KN;
  const put = (node, v) => { if (node.textContent !== v) node.textContent = v; };
  put(readout, `${off.toFixed(0)}° off the wind · ${kn.toFixed(1)} kn · heel ${Math.abs(s.heel / DEG).toFixed(0)}°`);
  put(stats.speed, kn.toFixed(1)); put(stats.angle, `${off.toFixed(0)}°`); put(stats.made, Math.abs(made).toFixed(1)); put(stats.word, made >= -0.05 ? "knots gained upwind" : "knots gained downwind");
  put(stats.slip, kn < 0.8 ? "–" : `${Math.min(90, Math.abs(f.slip / DEG)).toFixed(0)}°`);
}

// ---- Loop ---------------------------------------------------------------
function advance(dt) {
  gain.tws += (ui.tws * KN - gain.tws) * (1 - Math.exp(-dt * 1.5));
  helm(dt);
  M.step(s, { target: ui.target, tws: gain.tws, keel: ui.keel }, dt);
  const a = Math.abs(s.forces.alpha);
  look.flap += (1 - ramp(7.5 * DEG, 12 * DEG, a) - look.flap) * (1 - Math.exp(-dt * 5));
  look.flap *= 1;
  const want = Math.sign(s.boom || 1); look.crew += clamp(want - look.crew, -dt * 0.9, dt * 0.9);
  look.t += dt;
  if (s.t - chart.wake > 0.4) { chart.wake = s.t; trail.push([s.x, s.y]); if (trail.length > 420) trail.shift(); }
  blow(dt);
  if (scene) scene.step(s, dt);
}
function render(dt) {
  gain.show += ((ui.forces ? 1 : 0) - gain.show) * (1 - Math.exp(-dt * 8));
  const R = rotation();
  movingMesh(moving, s, look);
  const light = document.body.dataset.theme === "light";
  if (scene) scene.draw(s, { look: light ? LOOKS.light : LOOKS.dark, rotation: R, lift: lift(), moving, streaks: layStreaks(), waves: rollWaves(), ripple: 0.45 + 0.55 * clamp(gain.tws / (12 * KN), 0.3, 1.6), ring: 1, from: FROM });
  drawArrows(R, dt); drawFans(dt); drawChart(); words(dt);
}
let frame = 0, last = 0, owed = 0;
function tick(now) {
  const real = last ? Math.min(0.06, (now - last) / 1000) : 1 / 60; last = now; owed += real * PACE;
  while (owed >= DT * 0.999) { advance(DT); owed -= DT; }
  render(real * PACE);
  frame = ui.playing && ui.visible ? requestAnimationFrame(tick) : 0;
}
function run() { if (!frame && ui.playing && ui.visible) { last = 0; frame = requestAnimationFrame(tick); } }
function once() { if (!frame) requestAnimationFrame(() => render(0.3)); }

// ---- Controls -----------------------------------------------------------
const buttons = [...document.querySelectorAll("[data-mode]")], play = $("[data-play]"), wind = $("#sb-wind"), windOut = $("[data-wind]");
function reflect() {
  for (const b of buttons) b.setAttribute("aria-pressed", String(b.dataset.mode === ui.mode));
  play.textContent = ui.playing ? "Pause" : "Play";
  for (const [q, on] of [["[data-keel]", ui.keel === 1], ["[data-forces]", ui.forces]]) $(q).setAttribute("aria-checked", String(on));
  windOut.textContent = `${ui.tws} knots`;
}
function start() { ui.playing = true; reflect(); run(); }
function setMode(mode) { ui.mode = mode; ui.leg = 0; ui.legs = 0; ui.part = 0; ui.side = Math.sign(M.twaOf(s.heading)) || 1; start(); }
buttons.forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));
play.addEventListener("click", () => { ui.playing = !ui.playing; reflect(); run(); });
$("[data-keel]").addEventListener("click", () => { ui.keel = 1 - ui.keel; start(); });
$("[data-forces]").addEventListener("click", () => { ui.forces = !ui.forces; gain.show = frame ? gain.show : +ui.forces; reflect(); once(); });
$("[data-theme-button]").addEventListener("click", (e) => { const next = document.body.dataset.theme === "light" ? "dark" : "light"; document.body.dataset.theme = next; e.currentTarget.textContent = next === "light" ? "Dark" : "Light"; once(); });
wind.addEventListener("input", () => { ui.tws = +wind.value; start(); });
function steer(target) { ui.mode = "manual"; ui.target = wrap(target); start(); }
function aim(event) {
  const b = stage.getBoundingClientRect(), vx = ((event.clientX - b.left) / b.width) * W, vy = ((event.clientY - b.top) / b.height) * H;
  const [ox, oy] = P.origin, [sA, cA, sE] = camera.cam, a = (vx - ox) / camera.k, c = (vy - oy) / camera.k / sE;
  const x = a * sA + c * cA, y = -a * cA + c * sA;
  if (Math.hypot(x, y) > 1.5 * U) steer(Math.atan2(y, x));
}
let dragging = false;
stage.addEventListener("pointerdown", (e) => { dragging = e.pointerType !== "touch"; aim(e); });
stage.addEventListener("pointermove", (e) => { if (dragging) aim(e); });
window.addEventListener("pointerup", () => { dragging = false; });
stage.addEventListener("keydown", (e) => {
  const by = { ArrowLeft: -5, ArrowRight: 5 }[e.key]; if (!by) return;
  e.preventDefault(); steer((ui.mode === "manual" ? ui.target : s.heading) + by * DEG);
});
new IntersectionObserver((list) => { ui.visible = list[list.length - 1].isIntersecting; run(); }, { rootMargin: "80px" }).observe(stage);
window.addEventListener("resize", once);

for (let i = 0; i < 420; i++) advance(DT);
ui.leg = 4; look.flap = 0; gain.show = 1;
render(1);
reflect(); run();
window.sailing = { s, ui, advance, render, look };
