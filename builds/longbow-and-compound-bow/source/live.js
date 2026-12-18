import { iso } from "anatomy/iso-kit.mjs";
import * as M from "./model.mjs";
import * as B from "./bows.mjs";
import { createScene, LOOKS } from "./gl.mjs";
import { U, SPOTS, FIELD, VIEW } from "./scene.mjs";

const { P, F, camera } = DATA;
const { clamp, ramp, LB, KG } = M, RAD = Math.PI / 180;
const $ = (q) => document.querySelector(q), all = (q) => [...document.querySelectorAll(q)];
const stage = $(".sb-stage"), readout = $("[data-readout]"), still = matchMedia("(prefers-reduced-motion: reduce)");
const on = (x, y, z) => iso([x * U, y * U, z * U], P), field = (x, y, z) => iso([x, y, z], F);
const path = (pts) => pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("");
const scene = createScene($(".sb-sea"), camera, VIEW, U);
if (!scene) stage.dataset.flat = "";

// ---- State --------------------------------------------------------------
const ui = { same: false, angle: 42, hand: 0, touring: !still.matches, idle: 0, visible: true };
const SLOW = 1 / 45, FAST = 2.4; // the shot runs 45 times slower than life, the flight 2.4 times faster
const make = (bow, i, peak) => ({ bow, i, spot: SPOTS[i], peak: peak * LB, lb: peak, phase: "rest", s: 0, from: 0, t: 0, clock: 0, drop: 0, landed: null, pegs: [], shot: null, moving: new B.Mesh(), loads: new B.Mesh(), plates: 0,
  still: scene?.part(i ? B.compoundStatic() : B.longbowStatic()), rail: scene?.part(B.railMesh()), stand: scene?.part(B.standMesh()), live: scene?.part(), hang: scene?.part() });
const long = make(M.LONGBOW, 0, 100), comp = make(M.COMPOUND, 1, 60), bows = [long, comp];
const arrowOf = (b) => (ui.same ? M.COMPOUND.arrow : b.bow.arrow);
const drawOf = (b, s) => b.bow.brace + s * M.stroke(b.bow);

// Work out the whole shot at the moment of release.
function release(b) {
  const arrow = arrowOf(b), s0 = b.s, steps = [[0, s0]]; let s = s0, t = 0; const dt = 2e-5, L = M.stroke(b.bow);
  let guard = 0;
  while (s > 0 && guard++ < 8000) { const v = Math.max(1.2, M.speedAt(b.bow, b.peak, s0, s, arrow)); s -= (v * dt) / L; t += dt; if (guard % 12 === 0) steps.push([t, Math.max(0, s)]); }
  steps.push([t, 0]);
  const speed = M.speedAt(b.bow, b.peak, s0, 0, arrow), angle = ui.angle * RAD;
  b.shot = { steps, leave: t, speed, angle, arrow, kind: ui.same || b.i ? "carbon" : "wood", s0, flight: M.flight(speed, angle, arrow.drag) };
  b.phase = "shot"; b.ease = 0; b.clock = 0; b.drop = 0; b.held = drawOf(b, s0); b.fallFrom = b.hangZ; b.lastPlates = b.plates; b.landed = null;
}
function fire(list) {
  ui.idle = 0;
  for (const b of list) {
    if (b.phase === "hand" && b.s > 0.3) { b.phase = "ready"; b.t = 0.75; continue; }
    b.phase = "pull"; b.from = b.s; b.t = 0; b.landed = null; b.shot = null;
  }
  group = list; run();
}
let group = bows;
const PULL = 2.6, HOLD = 1.5;

// One clock for the whole shot: slow while the strings move, then easing up to faster than life.
function step(dt) {
  for (const b of bows) {
    if (b.phase === "pull") {
      b.t += dt / PULL; b.s = b.from + (1 - b.from) * ramp(0, 1, b.t);
      if (b.t >= 1) { b.phase = "ready"; b.t = 0; }
    } else if (b.phase === "ready") {
      b.t += dt; if (b.t > HOLD && group.every((q) => q.phase !== "pull")) group.filter((q) => q.phase === "ready").forEach(release);
    } else if (b.phase === "hand") b.s += (ui.hand - b.s) * (1 - Math.exp(-dt * 9));
    else if (b.phase === "shot") {
      const late = b.clock > Math.max(...bows.filter((q) => q.phase === "shot" && q.shot).map((q) => q.shot.leave)) * 1.7;
      b.ease = late ? Math.min(1, (b.ease ?? 0) + dt / 1.1) : 0;
      b.clock += dt * (SLOW + (FAST - SLOW) * ramp(0, 1, b.ease)); b.drop += dt;
      const st = b.shot.steps; let i = 1; while (i < st.length - 1 && st[i][0] < b.clock) i++;
      const [t0, a] = st[i - 1], [t1, c] = st[i]; b.s = b.clock >= b.shot.leave ? 0 : a + (c - a) * clamp((b.clock - t0) / (t1 - t0 || 1), 0, 1);
      if (b.clock - b.shot.leave > b.shot.flight.time && !b.landed) { b.landed = b.shot.flight.range; b.pegs.unshift(b.landed); b.pegs.length = Math.min(b.pegs.length, 4); ui.idle = 0; }
    }
    const load = b.phase === "shot" ? 0 : M.forceAt(b.bow, b.peak, b.s) / KG / 5;
    b.plates = b.phase === "shot" ? b.lastPlates : b.plates + (load - b.plates) * (1 - Math.exp(-dt * 14));
  }
  const busy = bows.some((b) => b.phase === "pull" || b.phase === "ready" || b.phase === "hand" || (b.phase === "shot" && !b.landed));
  ui.idle = busy ? 0 : ui.idle + dt;
  if (ui.touring && ui.idle > 5.5) fire(bows);
}

// ---- Drawing ------------------------------------------------------------
const EYE = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
let tilt = ui.angle;
const tags = bows.map((b) => $(`[data-tag="${b.bow.key}"]`));
function drawBows(dt) {
  tilt += (ui.angle - tilt) * (1 - Math.exp(-dt * 7));
  const a = tilt * RAD, c = Math.cos(a), n = Math.sin(a), R = new Float32Array([c, 0, n, 0, 1, 0, -n, 0, c]), parts = [];
  for (const b of bows) {
    const [x, y] = b.spot, T = [x, y, B.PIVOT], shot = b.phase === "shot" ? b.shot : null, d = drawOf(b, b.s), after = shot ? b.clock - shot.leave : -1;
    const ring = after > 0 ? Math.exp(-after * 45) * Math.sin(after * 700) : 0;
    const run = after > 0 ? shot.speed * after : 0, inView = !shot || run < 9;
    // Rebuild the bow only when something about it has changed.
    const key = `${d.toFixed(5)} ${ring.toFixed(4)} ${inView ? run.toFixed(4) : "gone"} ${!shot} ${ui.same} ${b.held}`;
    if (key !== b.key) {
      b.key = key; const m = b.moving; m.clear();
      const e = M.energyTo(b.bow, 1, b.s) / M.energyTo(b.bow, 1, 1);
      if (b.i) B.compoundMoving(m, d - ring * 0.012, { closed: !shot, held: shot ? b.held : null, work: e, wobble: ring * 0.06 }); else B.longbowMoving(m, d - ring * 0.022, { closed: !shot, held: shot ? b.held : null, wobble: ring * 0.05 });
      if (inView) B.arrowInto(m, d, shot ? shot.kind : ui.same || b.i ? "carbon" : "wood", run);
      b.live?.set(m);
    }
    // Rope over the pulley and the weights under it.
    const h = b.loads; h.clear();
    const px = x + c * -(B.REAR) - n * -0.055 - 0.055, pz = B.PIVOT + n * -(B.REAR) + c * -0.055, top = [px, y, pz], out = shot ? b.held : d;
    const hang = 0.16 + (out - b.bow.brace) + b.plates * B.PLATE + 0.16, low = pz - hang;
    let z = low;
    if (shot) z = Math.max(0.02, low - 0.5 * 9.81 * (b.drop * 0.55) ** 2); else if (b.phase === "pull" && b.s < 0.25) z = low;
    b.hangZ = z;
    const mid = B.weightsInto(h, top, 0, b.plates, { z });
    if (!shot) { const cr = [x - c * (out + 0.085), y, B.PIVOT - n * (out + 0.085)], pt = [x - c * B.REAR, y, B.PIVOT - n * B.REAR]; h.seg(cr, pt, 0, 1.3); }
    b.hang?.set(h);
    parts.push({ part: b.stand, R: EYE, T: [x, y, 0] }, { part: b.rail, R, T }, { part: b.still, R, T }, { part: b.live, R, T }, { part: b.hang, R: EYE, T: [0, 0, 0] });
    const kg = M.forceAt(b.bow, b.peak, b.s) / KG, at = on(px, y + 0.14, mid), tag = tags[b.i];
    tag.style.opacity = shot || kg < 0.5 ? 0 : 1; tag.setAttribute("transform", `translate(${(at[0] - 24).toFixed(1)} ${(at[1] + 5).toFixed(1)})`); put(tag.firstElementChild, `${kg.toFixed(0)} kg`);
  }
  scene?.draw(parts, document.body.dataset.theme === "light" ? LOOKS.light : LOOKS.dark);
}
// The range: both flights drawn over a 500 m field.
const lanes = bows.map((b) => { const y = b.i ? FIELD.lane * 1.5 + FIELD.gap : FIELD.lane * 0.5, g = $(`[data-lane="${b.bow.key}"]`); return { y, trail: g.querySelector("[data-trail]"), shade: g.querySelector("[data-shade]"), dart: g.querySelector("[data-dart]"), pegs: [...g.querySelectorAll("[data-peg]")] }; });
function drawRange() {
  bows.forEach((b, i) => {
    const l = lanes[i], s = b.shot, T = s ? b.clock - s.leave : -1;
    if (s && T > 0) {
      const p = s.flight.path, k = Math.min(p.length - 1, Math.floor(T / 0.01)), pts = [], sh = [];
      for (let j = 0; j <= k; j += Math.max(1, Math.floor(k / 70))) { pts.push(field(p[j][1], l.y, p[j][2])); sh.push(field(p[j][1], l.y, 0)); }
      pts.push(field(p[k][1], l.y, p[k][2])); sh.push(field(p[k][1], l.y, 0));
      l.trail.setAttribute("d", path(pts)); l.shade.setAttribute("d", path([sh[0], sh[sh.length - 1]]));
      const q = p[k], a = field(q[1], l.y, q[2]), f = field(q[1] + Math.cos(q[3]) * 10, l.y, q[2] + Math.sin(q[3]) * 10);
      l.dart.setAttribute("transform", `translate(${a[0].toFixed(1)} ${a[1].toFixed(1)}) rotate(${(Math.atan2(f[1] - a[1], f[0] - a[0]) / RAD).toFixed(1)})`); l.dart.style.opacity = 1;
    } else { l.dart.style.opacity = 0; if (b.phase === "pull" || b.phase === "ready") { l.trail.setAttribute("d", ""); l.shade.setAttribute("d", ""); } }
    l.pegs.forEach((g, j) => {
      const r = b.pegs[j], fresh = j === 0 && b.landed; g.style.opacity = r == null ? 0 : fresh ? 1 : 0.34;
      if (r == null) return; const [x, y] = field(r, l.y, 0); g.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`); const text = g.querySelector("text"); put(text, fresh ? `${r.toFixed(0)} m` : "");
    });
  });
}

// Chart: pull needed against how far the string has come back.
const C = { x0: 46, y0: 196, w: 250, h: 160 };
const cx = (d) => C.x0 + (d / 0.62) * C.w;
const chart = bows.map((b) => ({ line: $(`[data-curve="${b.bow.key}"]`), dot: $(`[data-dot="${b.bow.key}"]`), name: $(`[data-cname="${b.bow.key}"]`) })), ticks = all("[data-ytick]");
let topKg = 50;
const cy = (kg) => C.y0 - (kg / topKg) * C.h;
function drawCurves() {
  topKg = Math.max(...bows.map((b) => b.peak / KG)) * 1.12;
  const each = topKg > 60 ? 20 : topKg > 28 ? 10 : 5;
  ticks.forEach((t, i) => { const kg = i * each, y = cy(kg), show = kg <= topKg; t.style.opacity = show ? 1 : 0; t.setAttribute("transform", `translate(0 ${y.toFixed(1)})`); put(t.querySelector("text"), `${kg}`); });
  bows.forEach((b, i) => {
    const pts = Array.from({ length: 61 }, (_, j) => [cx((j / 60) * M.stroke(b.bow)), cy(M.forceAt(b.bow, b.peak, j / 60) / KG)]); chart[i].line.setAttribute("d", path(pts));
    const q = i ? pts[24] : pts[60]; chart[i].name.setAttribute("x", (i ? Math.max(q[0], 70) : q[0] - 4).toFixed(1)); chart[i].name.setAttribute("y", (i ? q[1] - 8 : q[1] - 9).toFixed(1));
  });
}
function drawDots() { bows.forEach((b, i) => { const n = chart[i].dot; n.style.opacity = b.phase === "shot" ? 0 : 1; n.setAttribute("cx", cx(b.s * M.stroke(b.bow)).toFixed(1)); n.setAttribute("cy", cy(M.forceAt(b.bow, b.peak, b.s) / KG).toFixed(1)); }); }

// ---- Words and numbers --------------------------------------------------
const put = (n, v) => { if (n.textContent !== v) n.textContent = v; };
const cell = (k, b) => $(`[data-${k}="${b.bow.key}"]`), kgOf = (f) => `${(f / KG).toFixed(0)} kg`;
function numbers() {
  for (const b of bows) {
    const a = arrowOf(b), e = M.energyTo(b.bow, b.peak, 1), v = M.speedAt(b.bow, b.peak, 1, 0, a);
    put(cell("peak", b), kgOf(b.peak)); put(cell("hold", b), kgOf(M.forceAt(b.bow, b.peak, 1))); put(cell("energy", b), `${e.toFixed(0)} J`); put(cell("share", b), `${(((0.5 * a.mass * v * v) / e) * 100).toFixed(0)}%`); put(cell("arrow", b), `${(a.mass * 1000).toFixed(0)} g`);
    put($(`[data-lbs="${b.bow.key}"]`), `${kgOf(b.peak)} (${b.lb} lb)`);
  }
  put($("[data-angle]"), `${ui.angle}°`); put(readout, `Both aimed ${ui.angle}° up`);
  drawCurves();
}
const head = $("[data-say-head]"), text = $("[data-say]");
function words() {
  for (const b of bows) { const s = b.shot; put(cell("speed", b), s ? `${(s.speed * 3.6).toFixed(0)} km/h` : "–"); put(cell("range", b), b.landed ? `${b.landed.toFixed(0)} m` : s && b.clock > s.leave ? `${s.flight.path[Math.min(s.flight.path.length - 1, Math.floor((b.clock - s.leave) / 0.01))][1].toFixed(0)} m` : "–"); }
  const hold = bows.map((b) => (M.forceAt(b.bow, b.peak, 1) / KG).toFixed(0)), any = (p) => bows.some((b) => b.phase === p);
  let h, t;
  if (any("shot") && bows.every((b) => b.phase !== "shot" || b.landed)) {
    const done = bows.filter((b) => b.landed);
    if (done.length === 2) {
      const gap = Math.round(comp.landed) - Math.round(long.landed), full = Math.min(...bows.map((b) => b.shot.s0)) > 0.97, less = long.peak - comp.peak;
      h = Math.abs(gap) < 4 ? "Both arrows landed level" : `The ${gap > 0 ? "compound bow" : "longbow"} won by ${Math.abs(gap).toFixed(0)} m`;
      t = !full ? "Neither shot counts as a full draw unless the strings go all the way back. Pull them further and more energy goes into the arrow."
        : gap > 0 ? `${less > 0 ? `It did that with ${(less / KG).toFixed(0)} kg less pull. ` : ""}The cams keep the pull near its peak for most of the draw, so a lighter pull stores nearly as much energy. The small light limbs also waste less of it, so more goes into the arrow. ${ui.same ? "Both bows used the same light arrow this time, so the whole difference comes from the bows." : "Its arrow weighs less than half as much too, which adds speed. Switch on “Same arrow in both” to take that away."}`
        : "At these settings the longbow's much heavier pull outweighs the compound bow's advantages. Try matching their draw weights.";
    } else { const b = done[0]; h = `The ${b.i ? "compound bow" : "longbow"}'s arrow flew ${b.landed.toFixed(0)} m`; t = "Fire the other one to compare them."; }
  } else if (any("shot")) { h = "Away they go"; if (bows.filter((b) => b.phase === "shot").length < 2) h = "Away it goes"; t = "The strings are shown 45 times slower than real life. Once the arrows are clear, the flight runs a bit faster than real time."; }
  else if (any("ready")) { h = "Holding at full draw"; t = `The longbow now needs ${hold[0]} kg to hold it back. The compound bow needs only ${hold[1]} kg, because its cams have turned over and taken the load. That gives an archer time to aim.`; }
  else if (any("pull") || any("hand")) { h = "Pulling the strings back"; t = "The hanging plates show how much weight it takes to hold each string where it is. The longbow gets harder all the way. The compound bow gets hard early, stays level, then drops away at the end."; }
  else { h = "Ready to shoot"; t = "Fire both bows, or pull the strings back slowly with the slider and watch the weights."; }
  if (head.textContent !== h) { head.textContent = h; } if (text.textContent !== t) text.textContent = t;
}

// ---- Loop and controls --------------------------------------------------
function render(dt) { drawBows(dt); drawRange(); drawDots(); words(); const s = Math.max(long.phase === "hand" ? 0 : long.s, comp.phase === "hand" ? 0 : comp.s); if (!bows.some((b) => b.phase === "hand") && document.activeElement !== slider) slider.value = Math.round(s * 100); }
let frame = 0, last = 0;
const settled = () => !ui.touring && bows.every((b) => b.phase === "rest" || (b.phase === "shot" && b.landed && b.drop > 1.5) || (b.phase === "hand" && Math.abs(b.s - ui.hand) < 0.0005)) && Math.abs(tilt - ui.angle) < 0.01;
function tick(now) { const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60; last = now; step(dt); render(dt); frame = ui.visible && !settled() ? requestAnimationFrame(tick) : 0; if (!frame) last = 0; }
function run() { if (!frame && ui.visible) { last = 0; frame = requestAnimationFrame(tick); } }
const slider = $("#sb-pull");
const touched = () => { ui.touring = false; };
all("[data-fire]").forEach((n) => n.addEventListener("click", () => { touched(); fire(n.dataset.fire === "both" ? bows : [n.dataset.fire === "longbow" ? long : comp]); }));
slider.addEventListener("input", () => { touched(); ui.hand = slider.value / 100; for (const b of bows) { if (b.phase !== "hand") { b.phase = "hand"; b.shot = null; b.landed = null; lanes[b.i].trail.setAttribute("d", ""); lanes[b.i].shade.setAttribute("d", ""); } } run(); });
const change = (id, f) => $(id).addEventListener("input", (e) => { touched(); f(+e.target.value); for (const b of bows) { b.pegs = []; if (b.phase === "shot") { b.phase = "rest"; b.shot = null; b.landed = null; lanes[b.i].trail.setAttribute("d", ""); lanes[b.i].shade.setAttribute("d", ""); } } numbers(); run(); });
change("#sb-longbow", (v) => { long.lb = v; long.peak = v * LB; }); change("#sb-compound", (v) => { comp.lb = v; comp.peak = v * LB; }); change("#sb-angle", (v) => { ui.angle = v; });
$("[data-same]").addEventListener("click", (e) => { touched(); ui.same = !ui.same; e.currentTarget.setAttribute("aria-checked", String(ui.same)); numbers(); run(); });
$("[data-theme-button]").addEventListener("click", (e) => { const next = document.body.dataset.theme === "light" ? "dark" : "light"; document.body.dataset.theme = next; e.currentTarget.textContent = next === "light" ? "Dark" : "Light"; run(); });
stage.addEventListener("click", () => { touched(); fire(bows); });
stage.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); touched(); fire(bows); } });
new IntersectionObserver((l) => { ui.visible = l[l.length - 1].isIntersecting; run(); }, { rootMargin: "80px" }).observe(stage);
window.addEventListener("resize", run);
numbers(); render(1);
if (ui.touring) fire(bows); else run();
window.archery = { bows, ui, step, render, fire, run, stop: () => { cancelAnimationFrame(frame); frame = 1; } };
