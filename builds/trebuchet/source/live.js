const T = makeParts(k, G, P, MODEL);
const M = MODEL.M;
const $ = (s) => document.querySelector(s);
const stage = $(".tr-stage"), svg = stage.querySelector("svg");
const layer = (n) => svg.querySelector(`[data-${n}]`);
const gMove = layer("movers"), gTrail = layer("trail"), gBall = layer("ball"), gRope = layer("rope"), gRopeFar = layer("rope-far"), gWheel = layer("wheel"), gMark = layer("marker"), gPegs = layer("pegs");
const readout = $("[data-readout]"), status = $("[data-status]");
const pinIn = $("#tr-pin"), massIn = $("#tr-mass"), fireBtn = $("#tr-fire");
const steps = [...document.querySelectorAll("[data-step]")];
const still = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

const START = MODEL.cocked(), A0 = START.q[0], REST = MODEL.stoneOf(START.q);
const FLOOR = 12.8 / T.U - M.H;
const N = 12;                                                     // links in the open sling
const PRESETS = [[5, 37], [5, 18], [5, 60], [6, 35]];             // a good throw, too early, too late, more weight

const set = { pin: 37, tonnes: 5 };                               // what the controls ask for
const now = { pin: 37, tonnes: 5 };                               // what the machine shows, easing toward it
let shot = null, t = 0, state = "ready", clock = 0, hold = false;
let nodes = null, old = null, links = 0, ropeY = 0, from = null, turn = 0.4, trailAlpha = 1, marker = 0;
let touring = !still.matches, tour = 0, visible = false, frame = 0, last = 0;
let pegs = [], lastText = "", lastStep = "";

const speedText = (v) => `${v.toFixed(0)} m/s`;
const say = (text) => { if (text !== lastText) { readout.textContent = text; lastText = text; } };
const tell = (text) => { if (!touring) status.textContent = text; };
const aim = (tonnes, pin) => MODEL.shoot(tonnes * 1000, pin, { until: 11 });
const sample = (time) => {
  const f = shot.frames, x = clamp(time / shot.every, 0, f.length - 1.001), i = Math.floor(x), u = x - i, a = f[i], b = f[i + 1];
  return { q: a.q.map((v, j) => mix(v, b.q[j], u)), stone: [mix(a.stone[0], b.stone[0], u), mix(a.stone[1], b.stone[1], u)], v: mix(a.v, b.v, u), free: time > shot.release.t, down: a.down };
};

// ---- the open sling once one cord has slipped off: a chain hung from the beam tip
function openSling(S) {
  const tip = MODEL.tipOf(S.q), c = S.stone, half = N / 2, dt = 1 / 480, e = sample(shot.release.t - dt);
  const tip0 = MODEL.tipOf(e.q), c0 = e.stone;
  const at = (a, b, i) => { const u = i <= half ? i / half : (N - i) / half; return [mix(a[0], b[0], u), mix(a[1], b[1], u)]; };
  nodes = Array.from({ length: N + 1 }, (_, i) => at(tip, c, i));
  old = Array.from({ length: N + 1 }, (_, i) => at(tip0, c0, i));
  links = M.sling / half;
}
function swingSling(tip, time, air = 3.2) {
  const n = Math.max(1, Math.min(24, Math.round(time * 480))), dt = time / n, a = nodes[0];
  const keep = Math.exp(-air * dt);
  for (let s = 1; s <= n; s++) {
    for (let i = 1; i <= N; i++) {
      const p = nodes[i], o = old[i], vx = (p[0] - o[0]) * keep, vz = (p[1] - o[1]) * keep;
      old[i] = [p[0], p[1]];
      nodes[i] = [p[0] + vx, p[1] + vz - M.g * dt * dt];
    }
    const head = [mix(a[0], tip[0], s / n), mix(a[1], tip[1], s / n)];
    nodes[0] = head; old[0] = head;
    for (let r = 0; r < 14; r++) for (let i = 0; i < N; i++) {
      const p = nodes[i], q = nodes[i + 1], dx = q[0] - p[0], dz = q[1] - p[1], d = Math.hypot(dx, dz) || 1e-6, g = (d - links) / d;
      if (i === 0) { q[0] -= dx * g; q[1] -= dz * g; } else { p[0] += dx * g * 0.5; p[1] += dz * g * 0.5; q[0] -= dx * g * 0.5; q[1] -= dz * g * 0.5; }
    }
    for (let i = 0; i < N - 1; i++) {                             // rope resists a sharp kink
      const p = nodes[i], q = nodes[i + 2], dx = q[0] - p[0], dz = q[1] - p[1], d = Math.hypot(dx, dz) || 1e-6, least = links * 1.1;
      if (d < least) { const g = (0.04 * (least - d)) / d; if (i) { p[0] -= dx * g; p[1] -= dz * g; } q[0] += dx * g; q[1] += dz * g; }
    }
    for (let i = 1; i <= N; i++) {                                // it drapes over the axle and lies on the trough
      const p = nodes[i], d = Math.hypot(p[0], p[1]);
      if (d < 0.3) { const g = 0.3 / (d || 1e-6); p[0] = (p[0] || 0.01) * g; p[1] *= g; }
      if (p[1] < FLOOR) { p[1] = FLOOR; old[i][0] = mix(old[i][0], p[0], 0.2); }
    }
  }
}

// ---- drawing
function trailSvg(upto) {
  if (!shot || upto <= 0) return "";
  const pts = [], dots = [], count = Math.min(shot.frames.length - 1, Math.floor(upto / shot.every));
  for (let i = 0; i <= count; i += 2) {
    const f = shot.frames[i], p = T.at(T.W(f.stone));
    if (f.down || p[0] > WIDTH + 30 || p[1] < -60) break;
    pts.push(p);
    if (i % 12 === 0) dots.push(p);                               // one mark every 1/20 s: spacing shows the speed
  }
  if (pts.length < 2) return "";
  const r = (v) => v.toFixed(1);
  return `<g opacity="${trailAlpha.toFixed(2)}"><path class="tr-trail" d="${pathOf(pts)}"/>${dots.map((p) => `<circle class="tr-dot" cx="${r(p[0])}" cy="${r(p[1])}" r="1.7"/>`).join("")}</g>`;
}
function drawRope(to, slack) { const [far, near] = T.winchRope(to, slack); gRopeFar.innerHTML = far; gRope.innerHTML = near; }
function drawMarker(m) { if (Math.abs(m - drawMarker.was) < 0.05) return; drawMarker.was = m; gMark.innerHTML = T.markerSvg(m); }
drawMarker.was = -1;
function drawPegs() { gPegs.innerHTML = T.D(pegs.map((m) => [T.ruleX(m), T.RULE.y + 5, 0.8]), { size: 1.5, tone: "hi" }); }
function setStep(name) {
  if (name === lastStep) return;
  lastStep = name;
  for (const s of steps) { if (s.dataset.step === name) s.setAttribute("aria-current", "step"); else s.removeAttribute("aria-current"); }
}
function results() {
  const r = shot.release, put = (n, v) => { $(`[data-out="${n}"]`).textContent = v; };
  $("#tr-which").textContent = `${(shot.mass / 1000).toFixed(1)} t, finger at ${shot.pin.toFixed(0)}°`;
  put("fall", `${r.fall.toFixed(2)} m`);
  put("given", `${(r.given / 1000).toFixed(0)} kJ`);
  put("got", `${(r.got / 1000).toFixed(0)} kJ (${Math.round((100 * r.got) / r.given)}%)`);
  put("speed", `${r.speed.toFixed(0)} m/s (${(r.speed * 3.6).toFixed(0)} km/h)`);
  put("angle", `${r.angle.toFixed(0)}° above level`);
  put("range", `${shot.land.x.toFixed(0)} m`);
}
function showShot(S) {
  const pose = { a: S.q[0], h: S.q[1], pin: now.pin, tonnes: now.tonnes, hook: state === "ready" ? 0 : 0.75 * smooth(0, 0.07, t) };
  if (S.free && nodes) { pose.nodes = nodes; pose.y = ropeY; } else pose.stone = S.stone;
  gMove.innerHTML = T.movers(pose);
  gBall.innerHTML = S.free && !S.down ? T.stoneSvg(T.W(S.stone)) : "";
}

// ---- what happens
function ready() {
  state = "ready"; clock = 0; t = 0; nodes = null; hold = false;
  turn %= Math.PI * 2;
  drawRope(T.REST_AT, 0.25); setStep("cocked");
}
function fire() {
  if (state === "ready") {
    shot = aim(set.tonnes, set.pin); now.pin = set.pin; now.tonnes = set.tonnes;
    t = 0; nodes = null; trailAlpha = 1; state = "shot"; hold = false;
    if (still.matches) { t = shot.release.t; hold = true; trailAlpha = 1; paintShot(); land(); }
  } else if (hold) { hold = false; if (still.matches) { ready(); gBall.innerHTML = ""; gTrail.innerHTML = ""; drawMarker(0); showReady(); } }
  else if (state === "down" || (state === "shot" && t > shot.release.t + 0.6)) { if (state === "shot") land(); wind(); }
  run();
}
function land() {
  if (shot.landed) return;
  results(); shot.landed = true; marker = Math.max(0, shot.land.x); drawMarker(marker);
  pegs = [...pegs.slice(-5), clamp(shot.land.x, 0, 310)]; drawPegs();
  const text = `landed at ${shot.land.x.toFixed(0)} m`;
  say(text); tell(`The stone ${text}.`);
}
function wind() {
  const S = sample(t);
  if (!nodes) { openSling(sample(shot.release.t)); ropeY = 8; }
  from = { a: S.q[0], h: S.q[1], marker };
  while (from.a < Math.PI * 0.2) from.a += Math.PI * 2;
  state = "wind"; clock = 0; hold = false; gBall.innerHTML = "";
}
function stopAt(name) {                                           // freeze the throw at one of the four moments
  takeOver();
  if (name === "cocked") { ready(); gBall.innerHTML = ""; gTrail.innerHTML = ""; drawMarker(0); showReady(); say("cocked"); return; }
  shot = aim(set.tonnes, set.pin); now.pin = set.pin; now.tonnes = set.tonnes; nodes = null; trailAlpha = 1; marker = 0; drawMarker(0);
  state = "shot"; hold = true; t = shot.release.t * { drop: 0.5, whip: 0.88, release: 1 }[name];
  drawRope(T.REST_AT, 0.25);
  paintShot(); run();
}
function showReady() { gMove.innerHTML = T.movers({ a: A0, h: START.q[1], pin: now.pin, tonnes: now.tonnes, hook: 0, stone: REST }); }
function paintShot() {
  const S = sample(t), r = shot.release;
  showShot(S);
  gTrail.innerHTML = trailSvg(t);
  if (S.free && !shot.landed) { marker = Math.max(0, S.stone[0]); drawMarker(marker); }
  setStep(t < r.t * 0.66 ? "drop" : t < r.t - 1e-6 ? "whip" : "release");
  if (t >= r.t - 1e-6 && !shot.told) { shot.told = true; results(); }
  if (shot.landed) return;
  if (t < r.t * 0.66) say(`weight falling · stone ${speedText(S.v)}`);
  else if (t < r.t - 1e-6) say(`sling whipping · stone ${speedText(S.v)}`);
  else if (S.stone[0] < 1) say(`let go · ${speedText(r.speed)} at ${r.angle.toFixed(0)}°`);
  else say(`flying · ${Math.max(0, S.stone[0]).toFixed(0)} m`);
}

const slowIn = $("#tr-slow");
// real speed by default; slow motion shows the throw at about a quarter of it
const WIND = 1.8;                                                 // how much faster than the first version it winds back
function tick(stamp) {
  const dt = last ? Math.min((stamp - last) / 1000, 1 / 30) : 1 / 60;
  last = stamp; frame = 0;
  let busy = true;
  const e = 1 - Math.exp(-dt / 0.16);
  if (state === "ready") {
    clock += dt;
    for (const n of ["pin", "tonnes"]) { now[n] += (set[n] - now[n]) * e; if (Math.abs(set[n] - now[n]) < 0.01) now[n] = set[n]; }
    showReady(); say(`cocked · ${set.tonnes.toFixed(1)} t · finger ${set.pin.toFixed(0)}°`);
    if (touring && clock > 1.1) fire();
    busy = touring || now.pin !== set.pin || now.tonnes !== set.tonnes || state !== "ready";
  } else if (state === "shot") {
    if (hold) busy = false;
    else {
      const r = shot.release, rate = slowIn.checked ? mix(0.27, 1.8, smooth(r.t + 0.1, r.t + 0.9, t)) : mix(1, 3, smooth(r.t + 0.5, r.t + 2, t)), was = t;
      t += dt * rate;
      const S = sample(t);
      if (S.free) {
        if (!nodes) { openSling(sample(r.t)); ropeY = 0; }
        swingSling(MODEL.tipOf(S.q), Math.max(1e-4, t - Math.max(was, r.t)));
        ropeY = 8 * smooth(0, 0.3, t - r.t);
      }
      paintShot();
      if (t >= shot.land.t) { land(); state = "down"; clock = 0; }
    }
  } else if (state === "down") {
    clock += dt; const was = t; t = Math.min(t + dt * 1.1, shot.frames.length * shot.every - 0.02);
    const S = sample(t); swingSling(MODEL.tipOf(S.q), Math.max(1e-4, t - was)); showShot(S);
    trailAlpha = mix(1, 0.5, smooth(0, 1.4, clock)); gTrail.innerHTML = trailSvg(99);
    if (clock > 1.1) wind();
  } else if (state === "wind") {
    clock += dt * WIND;
    const hookUp = smooth(0, 0.7, clock), pull = smooth(0.7, 4.1, clock), off = smooth(4.3, 5, clock), load = smooth(4.4, 5.4, clock);
    const a = mix(from.a, A0, pull), S = { q: [a, mix(from.h, -Math.PI / 2, smooth(0, 1.2, clock)), 0] };
    for (const n of ["pin", "tonnes"]) now[n] += (set[n] - now[n]) * e;
    const ring = T.ringAt(a), end = off > 0 ? G.lerp3(ring, T.REST_AT, off) : G.lerp3(T.REST_AT, ring, hookUp);
    const reach = (p) => Math.hypot(p[0] - T.DRUM_AT[0], p[1] - T.DRUM_AT[1], p[2] - T.DRUM_AT[2]);
    const len = reach(end); if (wind.len !== undefined && clock > dt * WIND * 1.5) turn += (wind.len - len) / 14; wind.len = len;
    drawRope(end, off > 0 ? 0.25 * off : 0.25 * (1 - hookUp)); gWheel.innerHTML = T.wheelSvg(turn);
    const tip = MODEL.tipOf(S.q), pose = { a, h: S.q[1], pin: now.pin, tonnes: now.tonnes, hook: 0.75 * (1 - smooth(3.9, 4.2, clock)) };
    swingSling(tip, dt * 2.2 * WIND, 1.8);
    const half = N / 2;
    pose.nodes = load > 0 ? nodes.map((p, i) => { const u = i <= half ? i / half : (N - i) / half; return [mix(p[0], mix(tip[0], REST[0], u), load), mix(p[1], mix(tip[1], REST[1], u), load)]; }) : nodes;
    pose.y = 8 * (1 - load);
    gMove.innerHTML = T.movers(pose);
    if (load > 0) gBall.innerHTML = `<g opacity="${smooth(0, 0.5, load).toFixed(2)}">${T.stoneSvg(T.W([mix(T.TROUGH.x1 / T.U - 0.2, REST[0], load), REST[1]]))}</g>`;
    trailAlpha = mix(0.5, 0.28, pull); gTrail.innerHTML = trailSvg(99);
    marker = from.marker * (1 - smooth(0.4, 2.4, clock)); drawMarker(marker);
    setStep("cocked"); say(clock < 4.3 ? "winding the beam down" : "loading the sling");
    if (clock >= 5.4) {
      gBall.innerHTML = ""; ready(); now.pin = set.pin; now.tonnes = set.tonnes; showReady();
      if (touring) { tour = (tour + 1) % PRESETS.length; [set.tonnes, set.pin] = PRESETS[tour]; showControls(); }
    }
  }
  if (busy && visible) frame = requestAnimationFrame(tick); else last = 0;
}
const run = () => { if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); } };

// ---- controls
function showControls() {
  pinIn.value = set.pin; massIn.value = set.tonnes;
  $("#tr-pin-out").textContent = `${set.pin.toFixed(0)}°`; $("#tr-mass-out").textContent = `${set.tonnes.toFixed(1)} t`;
}
function takeOver() { touring = false; }
function change(tonnes, pin) { takeOver(); set.tonnes = clamp(tonnes, 3, 6); set.pin = clamp(pin, 15, 60); showControls(); run(); }
pinIn.addEventListener("input", () => change(set.tonnes, +pinIn.value));
massIn.addEventListener("input", () => change(+massIn.value, set.pin));
fireBtn.addEventListener("click", () => { takeOver(); fire(); });
stage.addEventListener("click", () => { takeOver(); fire(); });
stage.addEventListener("keydown", (ev) => {
  const step = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [0.1, 0], ArrowDown: [-0.1, 0] }[ev.key];
  if (step) { ev.preventDefault(); const n = ev.shiftKey ? 5 : 1; change(Math.round((set.tonnes + step[0] * n) * 10) / 10, set.pin + step[1] * n); }
  else if (ev.key === " " || ev.key === "Enter") { ev.preventDefault(); if (!ev.repeat) { takeOver(); fire(); } }
});
for (const s of steps) s.querySelector("button").addEventListener("click", () => stopAt(s.dataset.step));
new IntersectionObserver((list) => { visible = list[list.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "120px 0px" }).observe(stage);

// opening picture: cocked, with the path the first throw will take shown faintly behind it
shot = aim(set.tonnes, set.pin); trailAlpha = 0.28; gTrail.innerHTML = trailSvg(99); results(); showControls(); setStep("cocked");

// keep the reader's settings if the page is updated while it is open
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ pin: set.pin, tonnes: set.tonnes, mine: !touring }));
hot?.ready?.((d) => { if (d?.mine) change(d.tonnes, d.pin); });
