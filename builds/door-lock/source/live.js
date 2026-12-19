const T1 = makeLock(k, G, P1, M, "lk"), S1 = makeScene(T1, makeFrame(k, G, P1, T1, M), M);
const slices = PS.map((P, i) => { const T = makeLock(k, G, P, M, `s${i}`); return makeSlice(T, makeFrame(k, G, P, T, M), M, SLICE.codes[i], SLICE.names[i], k); });
const $ = (s) => document.querySelector(s), still = matchMedia("(prefers-reduced-motion: reduce)"), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const s1 = $(".lk-stage"), s2 = $(".ls-stage"), slot1 = Object.fromEntries([...s1.querySelectorAll("[data-slot]")].map((g) => [g.dataset.slot, g]));
const slot2 = [...s2.querySelectorAll("[data-slice]")].map((g) => ({ plug: g.querySelector('[data-slot="plug"]'), pins: g.querySelector('[data-slot="pins"]') }));
const read1 = s1.closest(".iso-plate").querySelector("[data-readout]"), read2 = s2.closest(".iso-plate").querySelector("[data-readout]"), status = $("[data-status]");
const pushIn = $("#lk-push"), pushOut = $("#lk-push-out"), turnBtn = $("#lk-turn"), tryBtn = $("#ls-try"), keys = [...document.querySelectorAll("[name=lk-key]")], say = $("[data-say]");

// what has been asked for, and where things are. `in` runs from 0 (key just touching the lock) to 1 (all the way in)
const want = { name: "right", in: 0, turn: false, quick: false };
const is = { name: "right", out: M.OUT, vOut: 0, deg: 0, vDeg: 0, way: { right: 0, wrong: 1 }, jam: -1, tries: 0 };
const cut = { deg: [0, 0, 0], v: 0, on: false, age: -1 };
let touring = !still.matches, tourAt = 0, tourStep = 0, touring2 = !still.matches, wait2 = 0, seen1 = false, seen2 = false, frame = 0, last = 0, stopped = false; const drawn = {};
const put = (key, value, write) => { if (drawn[key] !== value) { drawn[key] = value; write(); } };
// move x toward a target with a steady push, a top speed and a soft stop
function glide(x, v, target, dt, accel, top) {
  const gap = target - x, aim = Math.sign(gap) * Math.min(top, Math.sqrt(2 * accel * Math.abs(gap)));
  v += clamp(aim - v, -accel * 1.6 * dt, accel * 1.6 * dt); const next = x + v * dt;
  return (target - next) * gap <= 0 || Math.abs(target - next) < 1e-3 ? [target, 0] : [next, v];
}
const home = () => is.way[is.name] <= 0 && is.out < 1e-6, fits = () => M.stacks(is.name, is.out).every((s) => s.ok);
// a stuck plug: three tries, each one knocking against the pins at the end of the play
const JAM = [[0, 0.34, 1], [0.34, 0.64, 1], [0.64, 1.0, 1]], knock = (t) => { for (const [a, b, h] of JAM) if (t >= a && t < b) { const u = (t - a) / (b - a); return h * Math.min(1, 2.6 * Math.sin(Math.PI * u) ** 2); } return 0; };
function advance(dt, calm) {
  const swap = want.name !== is.name;
  const outTo = swap || is.way[is.name] > 0 ? M.OUT : M.OUT * (1 - want.in), moveKey = Math.abs(is.out - outTo) > 1e-6, turnTo = want.turn && !swap && !moveKey && home() && fits() ? M.TURN : 0;
  if (calm) {
    is.deg = 0; if (swap) { is.way[is.name] = 1; is.name = want.name; }
    is.way[is.name] = 0; is.out = M.OUT * (1 - want.in);
    if (want.turn) { if (fits()) is.deg = M.TURN; else { want.turn = false; is.tries++; } }
    return;
  }
  // turning, or knocking against the pins
  if (want.turn && !swap && home() && !fits()) { if (is.jam < 0) { is.jam = 0; is.tries++; } is.jam += dt; is.deg = M.PLAY * knock(is.jam); if (is.jam >= 1) { is.jam = -1; is.deg = 0; want.turn = false; controls(); } return; }
  is.jam = -1;
  if (is.deg !== turnTo) [is.deg, is.vDeg] = glide(is.deg, is.vDeg, turnTo, dt, 620, 165);
  if (is.deg > 0) return;                                          // a turned plug holds the key in
  if (moveKey && is.way[is.name] <= 0) { [is.out, is.vOut] = want.quick ? glide(is.out, is.vOut, outTo, dt, 2400, 220) : glide(is.out, is.vOut, outTo, dt, 95, 25); return; }
  if (swap) { is.way[is.name] = Math.min(1, is.way[is.name] + dt / (is.name === "wrong" ? 1.05 : 0.75)); if (is.way[is.name] >= 1) is.name = want.name; return; }
  if (is.way[is.name] > 0) is.way[is.name] = Math.max(0, is.way[is.name] - dt / (is.name === "wrong" ? 1.05 : 0.75));
}
const settled = () => want.name === is.name && is.way[is.name] <= 0 && Math.abs(is.out - M.OUT * (1 - want.in)) < 1e-6 && is.jam < 0 && (want.turn ? is.deg === M.TURN : is.deg === 0);
function advance2(dt, calm) {
  if (calm) { cut.deg = [0, cut.on ? M.TURN : 0, 0]; return; }
  if (touring2) { wait2 += dt; if (wait2 > (cut.on ? 2.1 : 1.3)) { wait2 = 0; cut.on = !cut.on; if (cut.on) cut.age = 0; } }
  if (cut.age >= 0) { cut.age += dt; const d = M.PLAY * knock(cut.age); cut.deg[0] = cut.deg[2] = d; if (cut.age >= 1) cut.age = -1; }
  [cut.deg[1], cut.v] = glide(cut.deg[1], cut.v, cut.on ? M.TURN : 0, dt, 620, 165);
}
const settled2 = () => cut.age < 0 && cut.deg[1] === (cut.on ? M.TURN : 0);

function paint1() {
  const state = { name: is.name, out: is.out, deg: is.deg, way: is.way }, key = [is.name, is.out.toFixed(3), is.deg.toFixed(3), is.way.right.toFixed(4), is.way.wrong.toFixed(4)].join();
  put("fig1", key, () => { const m = S1.moving(state); for (const n in slot1) put(`a-${n}`, m[n], () => { slot1[n].innerHTML = m[n]; }); });
}
function paint2() { slices.forEach((s, i) => put(`deg${i}`, cut.deg[i].toFixed(3), () => { const m = s.moving(cut.deg[i]); slot2[i].plug.innerHTML = m.plug; slot2[i].pins.innerHTML = m.pins; })); }
const listOf = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`);
function words() {
  const list = S1.stacksOf(is), n = list.filter((s) => s.ok).length, tip = M.boltAt(is.deg) + M.BOLT.tip, free = tip <= M.STRIKE.y0, inHome = home();
  const state = is.jam >= 0 ? "stuck" : free ? "unlocked" : "locked", t = `${n} of 5 pins lined up · ${state}`;
  put("read1", t, () => { read1.textContent = t; });
  const bad = list.map((s, i) => [s, i + 1]).filter(([s]) => !s.ok), high = bad.filter(([s]) => s.off > 0).map(([, i]) => i), low = bad.filter(([s]) => s.off < 0).map(([, i]) => i);
  const line = free ? "The plug has turned and pulled the bolt back." : inHome && !bad.length ? "Every join between the pins sits level with the top of the plug, so it can turn." : inHome ? `Pins ${listOf(bad.map(([, i]) => i))} are in the way, so the plug can't turn.` : is.way[is.name] > 0 || is.out > 20 ? "With no key in, the springs push every steel pin down into the plug." : "The pins ride up and down over the cuts as the key slides past.";
  put("say", line, () => { say.textContent = line; });
  if (settled() && !touring) put("status", `${t}. ${line}`, () => { status.textContent = `${t}. ${line}`; });
  put("btn", want.turn, () => { turnBtn.textContent = want.turn ? "Turn it back" : "Turn the key"; });
  const shown = Math.round((want.quick ? want.in : 1 - is.out / M.OUT) * 100);
  put("push", shown + want.name, () => { pushOut.textContent = shown >= 100 ? "all the way in" : shown <= 0 ? "out" : `${shown}% in`; if (!want.quick || document.activeElement !== pushIn) pushIn.value = shown; });
  const t2 = settled2() && cut.on ? "only the middle one turns" : cut.on ? "trying all three" : "too deep · right · too shallow"; put("read2", t2, () => { read2.textContent = t2; });
  put("try", cut.on, () => { tryBtn.textContent = cut.on ? "Turn them back" : "Try all three"; });
}
function controls() { for (const x of keys) x.checked = x.value === want.name; }

// with nobody touching it: the right key goes in and opens it, then the wrong key tries
const ask = (o) => () => Object.assign(want, { quick: false }, o);
const TOUR = [[0.9, ask({ name: "right", in: 1 })], [1.9, ask({ turn: true })], [2.2, ask({ turn: false })], [1.1, ask({ in: 0 })], [1.6, ask({ name: "wrong", in: 0 })], [2.1, ask({ in: 1 })], [2.0, ask({ turn: true })], [2.4, ask({ in: 0 })], [1.6, ask({ name: "right", in: 0 })], [1.4, () => {}]];
function step(dt) {
  const calm = still.matches;
  if (touring) { tourAt += dt; if (tourAt >= TOUR[tourStep][0]) { tourAt -= TOUR[tourStep][0]; TOUR[tourStep][1](); tourStep = (tourStep + 1) % TOUR.length; controls(); } }
  const n = Math.max(1, Math.ceil(dt * 240 - 1e-9)); for (let i = 0; i < n; i++) { advance(dt / n, calm); advance2(dt / n, calm); }
}
function render() { paint1(); paint2(); words(); }
function tick(stamp) {
  const dt = last ? Math.min((stamp - last) / 1000, 1 / 30) : 1 / 60; last = stamp; frame = 0;
  step(dt); if (seen1) paint1(); if (seen2) paint2(); words();
  const busy = (seen1 && (touring || !settled())) || (seen2 && (touring2 || !settled2()));
  if (busy && !stopped && !still.matches) frame = requestAnimationFrame(tick); else last = 0;
}
const run = () => { if (!frame && !stopped && (seen1 || seen2)) { last = 0; frame = requestAnimationFrame(tick); } };
function act(o, quick = false) { touring = false; Object.assign(want, { quick }, o); controls(); run(); }
const push = (v, quick) => act({ in: clamp(v, 0, 1), turn: false }, quick);
const toggle = () => act(want.turn ? { turn: false } : { turn: true, in: 1 });
const choose = (name) => act(name === want.name ? {} : { name, in: 0, turn: false });
turnBtn.addEventListener("click", toggle);
pushIn.addEventListener("input", () => push(+pushIn.value / 100, true));
pushIn.addEventListener("change", () => { want.quick = false; });
for (const x of keys) x.addEventListener("change", () => choose(x.value));
// drag anywhere on the figure, along the line of the key
{
  const along = k.axisVector(P1, [1, 0, 0]), unit = along[0] ** 2 + along[1] ** 2; let from = null;
  s1.addEventListener("pointerdown", (e) => { if (e.button) return; from = { x: e.clientX, y: e.clientY, in: want.name === is.name ? 1 - is.out / M.OUT : 0, moved: false }; });
  s1.addEventListener("pointermove", (e) => {
    if (!from) return; const s = s1.querySelector("svg").viewBox.baseVal.width / s1.querySelector("svg").getBoundingClientRect().width, dx = (e.clientX - from.x) * s, dy = (e.clientY - from.y) * s;
    if (!from.moved) { if (Math.hypot(e.clientX - from.x, e.clientY - from.y) < 6) return; from.moved = true; try { s1.setPointerCapture(e.pointerId); } catch {} }
    push(from.in - (dx * along[0] + dy * along[1]) / unit / M.OUT, true);
  });
  const end = (e) => { if (from && !from.moved && e.type === "pointerup") toggle(); from = null; want.quick = false; };
  s1.addEventListener("pointerup", end); s1.addEventListener("pointercancel", end);
}
s1.addEventListener("keydown", (e) => {
  if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!e.repeat) toggle(); }
  else if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); push(want.in + (e.key === "ArrowLeft" ? 1 : -1) * (e.shiftKey ? 0.25 : 0.05), true); }
  else if (e.key === "Home" || e.key === "End") { e.preventDefault(); push(e.key === "End" ? 1 : 0); }
});
const tryAll = () => { touring2 = false; cut.on = !cut.on; if (cut.on) cut.age = 0; run(); };
s2.addEventListener("click", tryAll); tryBtn.addEventListener("click", tryAll);
s2.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!e.repeat) tryAll(); } });
for (const [el, set] of [[s1, (v) => { seen1 = v; }], [s2, (v) => { seen2 = v; }]]) new IntersectionObserver((l) => { set(l[l.length - 1].isIntersecting); run(); }, { rootMargin: "80px 0px" }).observe(el);

// for stepping the page on a fixed clock: stop(), then advance(seconds) and render() for each frame.
// setKey, insert, turn and pose take over from the idle loop; tour() hands back to it from the start
window.howItWorks = {
  advance(seconds) { const n = Math.max(1, Math.ceil(seconds * 60 - 1e-9)); for (let i = 0; i < n; i++) step(seconds / n); }, render,
  play() { stopped = false; run(); }, stop() { stopped = true; cancelAnimationFrame(frame); frame = 0; last = 0; },
  setKey: choose, insert: (v = 1) => push(v), turn: (on = true) => act(on ? { turn: true, in: 1 } : { turn: false }),
  pose({ key = "right", insert = 0, deg = 0 } = {}) { touring = false; Object.assign(want, { name: key, in: insert, turn: deg > 0, quick: false }); Object.assign(is, { name: key, out: M.OUT * (1 - insert), vOut: 0, deg, vDeg: 0, jam: -1, way: { right: key === "right" ? 0 : 1, wrong: key === "wrong" ? 0 : 1 } }); controls(); },
  tour() { window.howItWorks.pose(); touring = !still.matches; tourAt = 0; tourStep = 0; run(); },
  state: () => ({ key: is.name, insert: 1 - is.out / M.OUT, deg: is.deg, lined: S1.stacksOf(is).filter((s) => s.ok).length, settled: settled() }),
};
if (still.matches) want.in = 1;

// keep the reader's settings if the page is updated while it is open
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ name: want.name, in: want.in, turn: want.turn, mine: !touring }));
hot?.ready?.((d) => { if (d?.mine) act({ name: d.name, in: d.in, turn: d.turn }); });
controls(); words();
