import { iso } from "anatomy/iso-kit.mjs";
import * as M from "./model.mjs";
import { Mesh, hullMesh, movingMesh } from "./boat.mjs";
import { longshipMesh, longshipMoving } from "./longship.mjs";
import { createScene, LOOKS } from "./gl.mjs";
import { U, L, W, H, FANS, TANKS } from "./scene.mjs";

const { P, camera, views } = DATA;
const { DEG, KN, WIND_FROM: FROM, clamp, ramp, wrap } = M;
const $ = (q) => document.querySelector(q);
const stage = $(".sb-stage"), readout = $("[data-readout]");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const PACE = 1.5, DT = PACE / 60;
const at = (x, y, z) => iso([x * U, y * U, z * U], P);
const pathOf = (pts, close) => pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("") + (close ? "Z" : "");
const tws = { now: 12 * KN };

// ---- The two ships ------------------------------------------------------
const PUFFS = 64, TAIL = 13;
function makeShip(i, spec) {
  const [x, y, w, h] = views[i];
  const [ox, oy] = iso([TANKS[i] * U, 0, 0], P);
  const scene = createScene(document.querySelectorAll(".sb-sea")[i], { ...camera, origin: [ox - x, oy - y] }, [w, h], spec.hull(), spec);
  return { i, tx: TANKS[i], ...spec, scene, moving: new Mesh(), look: { t: 0, flap: 0, crew: -1 }, side: -1, leg: 0, target: FROM + spec.close, shown: { sail: [0, 0], keel: [0, 0], drive: 0 }, trail: [], from: [0, 0], puffs: Array.from({ length: PUFFS }, () => ({ life: -1 })), streaks: [] };
}
const yacht = makeShip(0, {
  key: "yacht", s: M.start(FROM + M.CLOSE), close: M.CLOSE, down: M.DOWN, legs: { upwind: 15, downwind: 18 },
  step: M.step, hull: hullMesh, move: movingMesh, press: 0.34, shape: [6.1, 1.95, 0, 0.34], wedge: 36 * DEG,
  ce: (s) => [0.1, -Math.sin(s.boom) * 1.6, 6.6], foil: [0.2, 0, -1.7], bow: [6.6, 0, 1],
  flap: (f) => 1 - ramp(7.5 * DEG, 12 * DEG, Math.abs(f.alpha)),
  cores: (s) => [[s.gennaker > 0.4 ? 3.6 : 2.2, -Math.sin(s.boom) * 1.8, 1], [-1.2, -Math.sin(s.boom) * 2.2, 0.9]],
  spin: (f, s) => -0.85 * f.cl * f.aws * s.power,
});
const longship = makeShip(1, {
  key: "ship", s: M.startLongship(FROM + M.SHIP_CLOSE), close: M.SHIP_CLOSE, down: M.SHIP_DOWN, legs: { upwind: 50, downwind: 1e9 },
  step: M.stepLongship, hull: longshipMesh, move: longshipMoving, press: 0.24, shape: [8.3, 1.25, 1, 0.16], wedge: 55 * DEG,
  ce: (s) => [0.35 + Math.cos(s.brace) * s.fill, -Math.sin(s.brace) * s.fill, 5.2], foil: [0.2, 0, -0.35], bow: [9.4, 0, 0.9],
  flap: (f) => 1 - ramp(13 * DEG, 19 * DEG, f.alpha),
  cores: () => [[0.35, 0, 1.2]],
  spin: (f, s) => { const c = Math.cos(s.heading), n = Math.sin(s.heading), ax = -Math.cos(f.awa), ay = -Math.sin(f.awa), wx = ax * c - ay * n, wy = ax * n + ay * c; return -0.85 * Math.sign(wx * f.lift[1] - wy * f.lift[0]) * f.cl * f.aws * s.power; },
});
longship.s.brace = -60 * DEG;
const ships = [yacht, longship];
const ready = ships.every((b) => b.scene);
if (!ready) stage.dataset.flat = "";

const ui = { mode: "tour", tws: 12, forces: true, part: 0, clock: 0, playing: !still.matches, visible: true, heading: FROM + M.CLOSE };
const gain = { show: 1 };

// ---- The two helmsmen ---------------------------------------------------
const PARTS = [["upwind", 84], ["same", 34], ["reach", 22], ["downwind", 38]];
const course = () => (ui.mode === "tour" ? PARTS[ui.part][0] : ui.mode);
const newCourse = () => { ui.clock = 0; for (const b of ships) { b.leg = 0; b.trail = []; b.from = [b.s.x, b.s.y]; b.mark = b.s.t; } };
function helm(dt) {
  ui.clock += dt;
  if (ui.mode === "tour" && ui.clock > PARTS[ui.part][1]) { ui.part = (ui.part + 1) % PARTS.length; newCourse(); }
  const c = course();
  for (const b of ships) {
    if (c === "manual") { b.target = ui.heading; continue; }
    // After a tack the longship has to bear away and build speed before it can point up again.
    const weak = b === longship ? 30 * DEG * clamp((3.6 - b.s.u / KN) / 1.6, 0, 1) : 0;
    const aim = { upwind: b.close + weak, same: 45 * DEG, reach: 90 * DEG, downwind: b.down, into: 0 }[c];
    b.target = wrap(FROM - b.side * aim);
    b.leg += dt;
    if (Math.abs(wrap(b.target - b.s.heading)) > 0.2) b.leg = Math.min(b.leg, 3);
    if (b.leg > (b.legs[c] ?? 1e9)) { b.side = -b.side; b.leg = 0; }
  }
}

// ---- Wind streaks: air moving over the water, bent by the sails ---------
const rand = (a, b) => a + Math.random() * (b - a);
function launch(p, s, anywhere) {
  const edge = !anywhere && Math.random() < 0.55;
  p.x = s.x + rand(-L, L); p.y = s.y + (edge ? -L + rand(0, 2) : rand(-L, L * 0.8)); p.z = rand(1.2, 12.5); p.life = 0; p.span = rand(1.6, 3.4); p.clock = 0;
  p.tail = Array.from({ length: TAIL }, () => [p.x, p.y]);
}
function blow(b, dt) {
  const { s } = b, f = s.forces, c = Math.cos(s.heading), n = Math.sin(s.heading);
  const cores = b.cores(s).map(([x, y, w]) => [s.x + x * c - y * n, s.y + x * n + y * c, w]), spin = b.spin(f, s);
  const wx = -Math.cos(FROM) * tws.now, wy = -Math.sin(FROM) * tws.now;
  for (const p of b.puffs) {
    if (p.life < 0) launch(p, s, true);
    let vx = wx, vy = wy;
    const reach = 1 - ramp(8, 14, p.z);
    for (const [x, y, w] of cores) { const rx = p.x - x, ry = p.y - y, k = (spin * w * reach) / (rx * rx + ry * ry + 3.2); vx += -ry * k; vy += rx * k; }
    p.x += vx * dt; p.y += vy * dt; p.life += dt; p.clock += dt;
    if (p.clock > 0.05) { p.clock = 0; p.tail.pop(); p.tail.unshift([p.x, p.y]); }
    if (p.life > p.span || Math.abs(p.x - s.x) > L + 1 || Math.abs(p.y - s.y) > L + 3) launch(p, s);
  }
}
function layStreaks(b) {
  const out = b.streaks; out.length = 0;
  for (const p of b.puffs) {
    if (p.life < 0) continue;
    const own = ramp(0, 0.5, p.life) * (1 - ramp(p.span - 0.6, p.span, p.life)) * 0.62;
    const pts = [[p.x, p.y], ...p.tail].map(([x, y]) => [x - b.s.x, y - b.s.y]);
    const fade = pts.map(([x, y], i) => own * (1 - i / TAIL) * (1 - ramp(L - 2.5, L - 0.2, Math.max(Math.abs(x), Math.abs(y)))));
    for (let i = 0; i + 1 < pts.length; i++) {
      if (fade[i] < 0.01 && fade[i + 1] < 0.01) continue;
      const a = pts[i], e = pts[i + 1];
      for (const [side, end] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) out.push(a[0], a[1], p.z, e[0], e[1], p.z, side, end, fade[i], fade[i + 1]);
    }
  }
  return out;
}

// ---- Ripples the wind raises, the same sea in both tanks ----------------
const RIPPLES = [[1.95, -18, 1.95], [1.8, 17, 1.95], [1.55, -5, 1.1], [2.7, 5, 1.1], [4.0, -9, 0.75], [1.25, 24, 0.6], [1.35, -27, 0.6], [0.95, 6, 0.3]].map(([len, turn, size], i) => {
  const k = (2 * Math.PI) / len, a = FROM + Math.PI + turn * DEG;
  return { kx: Math.cos(a) * k, ky: Math.sin(a) * k, w: Math.sqrt(9.81 * k), A: (size * 0.105) / (k * k), at: i * 1.7 };
});
const waves = new Float32Array(32);
function rollWaves(s) { RIPPLES.forEach((r, i) => waves.set([r.kx, r.ky, r.A, (r.kx * s.x + r.ky * s.y - r.w * s.t + r.at) % (2 * Math.PI)], i * 4)); return waves; }

// ---- Arrows, fans -------------------------------------------------------
function rotation(s) {
  const c = Math.cos(s.heading), n = Math.sin(s.heading), h = Math.cos(s.heel), k = Math.sin(s.heel);
  const pitch = 0.012 * Math.sin(s.t * 1.7) - 0.004 * Math.abs(s.u);
  return new Float32Array([c, n, pitch, -n * h, c * h, -k, -n * k - c * pitch, c * k - n * pitch, h]);
}
const lift = (s) => -0.03 + 0.035 * Math.sin(s.t * 1.3);
function arrow(node, from, vec, size, tx) {
  const len = Math.hypot(vec[0], vec[1]), show = clamp((len - 0.35) / 0.5, 0, 1) * gain.show;
  node.style.opacity = show.toFixed(2);
  if (!show) return;
  const d = [vec[0] / len, vec[1] / len], o = [-d[1], d[0]]; size *= 0.45 + 0.55 * clamp(len / 1.9, 0, 1);
  const head = Math.min(1.25 * size, len * 0.6), a = 0.17 * size, b = 0.52 * size;
  const q = (along, across) => at(tx + from[0] + d[0] * along + o[0] * across, from[1] + d[1] * along + o[1] * across, from[2]);
  const ring = pathOf([q(0, -a), q(len - head, -a), q(len - head, -b), q(len, 0), q(len - head, b), q(len - head, a), q(0, a)], true);
  for (const p of node.children) p.setAttribute("d", ring);
}
function drawArrows(b, R, dt) {
  const { s, shown } = b, f = s.forces, ease = 1 - Math.exp(-dt * 5), c = Math.cos(s.heading), n = Math.sin(s.heading), scale = 1.25 / 1000;
  const turn = ([x, y]) => [(x * c - y * n) * scale, (x * n + y * c) * scale];
  const go = (now, to) => [now[0] + (to[0] - now[0]) * ease, now[1] + (to[1] - now[1]) * ease];
  shown.sail = go(shown.sail, turn(f.sail)); shown.keel = go(shown.keel, turn(f.keel)); shown.drive += (f.drive * scale - shown.drive) * ease;
  const local = ([x, y, z]) => [0, 1, 2].map((k) => R[k] * x + R[3 + k] * y + R[6 + k] * z);
  b.arrows ??= Object.fromEntries(["sail", "keel", "drive"].map((k) => [k, $(`[data-arrow="${b.key}-${k}"]`)]));
  arrow(b.arrows.sail, local(b.ce(s)), shown.sail, 1.2, b.tx);
  arrow(b.arrows.keel, local(b.foil), shown.keel, 1.1, b.tx);
  arrow(b.arrows.drive, local(b.bow), [c * shown.drive, n * shown.drive], 1.2, b.tx);
}
const fans = [...document.querySelectorAll("[data-fan]")];
let spin = 0;
function drawFans(dt) {
  spin += dt * tws.now * 1.6;
  fans.forEach((node, i) => {
    const cx = FANS.xs[i], a0 = spin + i * 0.7; let d = "";
    for (let k = 0; k < 5; k++) {
      const a = a0 + (k * Math.PI * 2) / 5, r = FANS.r * 0.9, q = (rr, b) => at(cx + Math.cos(a + b) * rr, FANS.y + 0.05, FANS.z + Math.sin(a + b) * rr);
      d += pathOf([q(0.34, -0.3), q(r * 0.6, -0.1), q(r, 0.02), q(r, 0.42), q(r * 0.62, 0.5), q(0.34, 0.5)], true);
    }
    node.setAttribute("d", d);
  });
}

// ---- The chart: both tracks from one starting point, wind from the top --
const chart = { grid: $("#sb-grid"), start: $("[data-start]"), k: 1.2, ox: 150, oy: 100, ships: ships.map((b) => ({ line: $(`[data-track="${b.key}"]`), here: $(`[data-here="${b.key}"]`), name: $(`[data-name="${b.key}"]`) })) };
function drawChart(dt, snap) {
  const CW = 300, CH = 200, rel = ships.map((b) => [...b.trail, [b.s.x, b.s.y]].map(([x, y]) => [x - b.from[0], y - b.from[1]]));
  const all = [[0, 0], ...rel.flat()], xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const k = Math.min(1.5, 190 / (x1 - x0 + 1), 112 / (y1 - y0 + 1)), e = snap ? 1 : 1 - Math.exp(-dt * 2.5);
  chart.k += (k - chart.k) * e; chart.ox += (CW / 2 - ((x0 + x1) / 2) * k - chart.ox) * e; chart.oy += (CH / 2 + 14 - ((y0 + y1) / 2) * k - chart.oy) * e;
  const put = ([x, y]) => [chart.ox + x * chart.k, chart.oy + y * chart.k];
  rel.forEach((pts, i) => {
    const c = chart.ships[i], [hx, hy] = put(pts[pts.length - 1]), right = hx > put(rel[1 - i][rel[1 - i].length - 1])[0] || (hx < 60);
    c.line.setAttribute("d", pathOf(pts.map(put)));
    c.here.setAttribute("transform", `translate(${hx.toFixed(1)} ${hy.toFixed(1)}) rotate(${(ships[i].s.heading / DEG + 90).toFixed(1)})`);
    const side = right && hx < 215 ? 1 : -1;
    c.name.setAttribute("x", (hx + side * 12).toFixed(1)); c.name.setAttribute("y", (hy + 4 + (Math.abs(hy - put(rel[1 - i][rel[1 - i].length - 1])[1]) < 14 && Math.abs(hx - put(rel[1 - i][rel[1 - i].length - 1])[0]) < 90 ? (i ? 9 : -9) : 0)).toFixed(1));
    c.name.setAttribute("text-anchor", side > 0 ? "start" : "end");
  });
  const [sx, sy] = put([0, 0]);
  chart.start.setAttribute("cx", sx.toFixed(1)); chart.start.setAttribute("cy", sy.toFixed(1));
  const cell = 50 * chart.k; chart.grid.setAttribute("width", cell); chart.grid.setAttribute("height", cell);
  chart.grid.setAttribute("patternTransform", `translate(${sx - cell / 2} ${sy - cell / 2})`); chart.grid.firstElementChild.setAttribute("cx", cell / 2); chart.grid.firstElementChild.setAttribute("cy", cell / 2);
}

// ---- Words and numbers --------------------------------------------------
const SAY = {
  upwind: ["Getting upwind", "Both crews are trying to reach a point straight into the wind, so both have to zigzag. The yacht can aim about 42° from the wind. The Viking ship's square sail starts to flap if it aims much closer than 60°, and its shallow hull slips sideways. It also loses most of its speed every time it turns, so it sails a long way for a small gain."],
  same: ["Both aiming 45° from the wind", "The yacht sails along at full speed. The Viking ship's sail can't turn far enough to fill from here, so it flaps, loses its pull and the ship drifts to a stop."],
  reach: ["Sailing across the wind", "With the wind from the side, the square sail fills and the Viking ship gets moving. The yacht is still faster. It has about twice the sail area."],
  downwind: ["Sailing with the wind", "This is what a square sail does best. The Viking ship points almost straight downwind and lets the wind push. The yacht hoists its big gennaker and zigzags. The gap between them is much smaller than it was upwind."],
  into: ["Straight into the wind", "Neither of them can sail this way. The sails flap, both stop, and then the wind pushes them backwards. A Viking crew could take the sail down and row."],
  manual: ["You're steering both", "Both ships are aiming the same way. Turn them slowly towards the fans and watch which one stops first."],
};
const head = $("[data-say-head]"), text = $("[data-say]"), gained = $("[data-gained-word]");
const cells = Object.fromEntries(ships.map((b) => [b.key, Object.fromEntries(["speed", "angle", "slip", "gain"].map((k) => [k, $(`[data-${k}="${b.key}"]`)]))]));
let said = "";
const put = (node, v) => { if (node.textContent !== v) node.textContent = v; };
function words() {
  const c = course();
  if (c !== said) { said = c; head.textContent = SAY[c][0]; text.textContent = SAY[c][1]; }
  const gains = ships.map((b) => b.from[1] - b.s.y), down = Math.max(...gains) < -4;
  ships.forEach((b, i) => {
    const f = b.s.forces, kn = Math.hypot(b.s.u, b.s.v) / KN, n = cells[b.key], g = Math.round(down ? -gains[i] : gains[i]);
    put(n.speed, `${kn.toFixed(1)} kn`); put(n.angle, `${(Math.abs(f.twa) / DEG).toFixed(0)}°`);
    put(n.slip, kn < 1.2 || b.s.u < 0 ? "–" : `${Math.abs(f.slip / DEG).toFixed(0)}°`); put(n.gain, `${g === 0 ? 0 : g} m`.replace("-", "−"));
  });
  put(gained, down ? "Gained downwind" : "Gained upwind");
  put(readout, `Same wind, ${ui.tws} knots`);
}

// ---- Loop ---------------------------------------------------------------
function advance(dt) {
  tws.now += (ui.tws * KN - tws.now) * (1 - Math.exp(-dt * 1.5));
  helm(dt);
  for (const b of ships) {
    const { s, look } = b;
    b.step(s, { target: b.target, tws: tws.now, keel: 1 }, dt);
    look.flap += (b.flap(s.forces) - look.flap) * (1 - Math.exp(-dt * 4));
    look.crew += clamp(Math.sign(s.boom || 1) - look.crew, -dt * 0.9, dt * 0.9);
    look.t += dt;
    if (s.t - (b.mark ?? -1) > 0.5) { b.mark = s.t; b.trail.push([s.x, s.y]); if (b.trail.length > 700) { b.trail.shift(); } }
    blow(b, dt);
    b.scene?.step(s, dt);
  }
}
function render(dt, snap) {
  gain.show += ((ui.forces ? 1 : 0) - gain.show) * (1 - Math.exp(-dt * 8));
  const look = document.body.dataset.theme === "light" ? LOOKS.light : LOOKS.dark;
  for (const b of ships) {
    const R = rotation(b.s);
    b.move(b.moving, b.s, b.look);
    b.scene?.draw(b.s, { look, rotation: R, lift: lift(b.s), moving: b.moving, streaks: layStreaks(b), waves: rollWaves(b.s), ripple: 0.45 + 0.55 * clamp(tws.now / (12 * KN), 0.3, 1.6), ring: 1, from: FROM });
    drawArrows(b, R, dt);
  }
  drawFans(dt); drawChart(dt, snap); words();
}
let frame = 0, last = 0, owed = 0;
function tick(now) {
  const real = last ? Math.min(0.06, (now - last) / 1000) : 1 / 60; last = now; owed += real * PACE;
  while (owed >= DT * 0.999) { advance(DT); owed -= DT; }
  render(real * PACE);
  frame = ui.playing && ui.visible ? requestAnimationFrame(tick) : 0;
}
function run() { if (!frame && ui.playing && ui.visible) { last = 0; frame = requestAnimationFrame(tick); } }
function once() { if (!frame) requestAnimationFrame(() => render(0.3, true)); }

// ---- Controls -----------------------------------------------------------
const buttons = [...document.querySelectorAll("[data-mode]")], play = $("[data-play]"), wind = $("#sb-wind"), windOut = $("[data-wind]");
function reflect() {
  for (const b of buttons) b.setAttribute("aria-pressed", String(b.dataset.mode === ui.mode));
  play.textContent = ui.playing ? "Pause" : "Play";
  $("[data-forces]").setAttribute("aria-checked", String(ui.forces));
  windOut.textContent = `${ui.tws} knots`;
}
function start() { ui.playing = true; reflect(); run(); }
function setMode(mode) { ui.mode = mode; ui.part = 0; for (const b of ships) b.side = Math.sign(M.twaOf(b.s.heading)) || 1; if (mode === "same") longship.side = yacht.side; newCourse(); start(); }
buttons.forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));
play.addEventListener("click", () => { ui.playing = !ui.playing; reflect(); run(); });
$("[data-forces]").addEventListener("click", () => { ui.forces = !ui.forces; gain.show = frame ? gain.show : +ui.forces; reflect(); once(); });
$("[data-theme-button]").addEventListener("click", (e) => { const next = document.body.dataset.theme === "light" ? "dark" : "light"; document.body.dataset.theme = next; e.currentTarget.textContent = next === "light" ? "Dark" : "Light"; once(); });
wind.addEventListener("input", () => { ui.tws = +wind.value; start(); });
function steer(target) { if (ui.mode !== "manual") { ui.mode = "manual"; newCourse(); } ui.heading = wrap(target); start(); }
function aim(event) {
  const b = stage.getBoundingClientRect(), vx = ((event.clientX - b.left) / b.width) * W, vy = ((event.clientY - b.top) / b.height) * H;
  const [ox, oy] = P.origin, [sA, cA, sE] = camera.cam, a = (vx - ox) / camera.k / U, c = (vy - oy) / camera.k / sE / U;
  const x = a * sA + c * cA, y = -a * cA + c * sA, near = TANKS.reduce((m, t) => (Math.abs(x - t) < Math.abs(x - m) ? t : m));
  if (Math.hypot(x - near, y) > 1.5 && Math.abs(x - near) < L + 2 && Math.abs(y) < L + 2) steer(Math.atan2(y, x - near));
}
let dragging = false;
stage.addEventListener("pointerdown", (e) => { dragging = e.pointerType !== "touch"; aim(e); });
stage.addEventListener("pointermove", (e) => { if (dragging) aim(e); });
window.addEventListener("pointerup", () => { dragging = false; });
stage.addEventListener("keydown", (e) => {
  const by = { ArrowLeft: -5, ArrowRight: 5 }[e.key]; if (!by) return;
  e.preventDefault(); steer((ui.mode === "manual" ? ui.heading : yacht.s.heading) + by * DEG);
});
new IntersectionObserver((list) => { ui.visible = list[list.length - 1].isIntersecting; run(); }, { rootMargin: "80px" }).observe(stage);
window.addEventListener("resize", once);

for (let i = 0; i < 420; i++) { advance(DT); if (i === 419) newCourse(); }
for (let i = 0; i < 240; i++) advance(DT);
render(1, true); reflect(); run();
window.sailing = { ships, yacht, longship, ui, advance, render, setMode, newCourse };
