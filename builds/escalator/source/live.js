const T = makeParts(k, G, VIEW.P1, MODEL), T2 = makeParts(k, G, VIEW.P2, MODEL), { M } = MODEL;
const $ = (s) => document.querySelector(s), still = matchMedia("(prefers-reduced-motion: reduce)"), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const s1 = $(".es-stage"), s2 = $(".ec-stage"), el = {}; for (const n of document.querySelectorAll("[data-g]")) el[n.dataset.g] = n;
const read1 = s1.closest(".iso-plate").querySelector("[data-readout]"), read2 = s2.closest(".iso-plate").querySelector("[data-readout]"), status = $("[data-status]"), hint1 = s1.closest(".iso-plate").querySelector("[data-corner=hint]");
const lamps = [...document.querySelectorAll("[data-lamp]")], dirs = [...document.querySelectorAll("[name=es-dir]")], level = $("#es-riders"), panelBox = $("#es-panel");
// the page carries one drawing of each repeated part; make the rest here
for (const n of document.querySelectorAll("[data-copies]")) { const one = [...n.children]; for (let i = 1; i < +n.dataset.copies; i++) for (const c of one) n.append(c.cloneNode(true)); }
const kids = (n) => [...el[n].children];

// what is asked for, and where things are
const want = { dir: 1, level: 3, open: true };
const is = { v: M.speed, travel: 140, panel: 1, kw: 0, crowd: Array.from({ length: 8 }, (_, i) => (MODEL.taken(i, 3) ? 1 : 0)) };
let intro = null, frame = 0, last = 0, seen1 = false, seen2 = false, shown = {}, held = false;
const put = (key, value, write) => { if (shown[key] !== value) { shown[key] = value; write(value); } };
const attr = (n, name, value) => put(n + name, value, (v) => el[n].setAttribute(name, v));

// ---- the clock
function advance(dt, calm) {
  if (intro !== null && intro >= 0) { intro += dt; if (intro > 1.5) { intro = null; want.open = true; controls(); } }
  const goal = want.dir * M.speed, dv = M.accel * dt, v0 = is.v;
  is.v = calm ? goal : Math.abs(goal - is.v) <= dv ? goal : is.v + Math.sign(goal - is.v) * dv;
  if (!calm) is.travel += ((v0 + is.v) / 2) * 1000 * dt;
  const open = want.open ? 1 : 0; is.panel = calm ? open : is.panel + clamp(open - is.panel, -dt / 1.5, dt / 1.5);
  is.crowd.forEach((a, i) => { const b = MODEL.taken(i, want.level) ? 1 : 0; is.crowd[i] = calm ? b : a + clamp(b - a, -dt / 0.4, dt / 0.4); });
  const w = load(); is.kw += (w.watts / 1000 - is.kw) * (calm ? 1 : 1 - Math.exp(-dt / 0.25));
}
// everyone now on or near the escalator: a rider belongs to a step, so where it is depends only on how far the steps have travelled
function people() {
  const out = [], lo = Math.ceil((-900 - is.travel) / M.pitch), hi = Math.floor((MODEL.RUN + 1100 - is.travel) / M.pitch);
  for (let i = lo; i <= hi; i++) { const a = is.crowd[((i % 8) + 8) % 8]; if (a <= 0) continue; const p = MODEL.rider(is.travel + i * M.pitch, Math.abs(is.v) / M.speed); if (p.shown > 0) out.push({ i, a, ...p }); }
  return out;
}
function load() {
  let riders = 0, climb = 0; for (const p of people()) { if (p.aboard) riders += p.a; climb += p.climb * p.a; }
  return { riders, climb, watts: MODEL.power(is.v, riders, climb) };
}

// ---- Fig 1
const stepEls = kids("under").map((node) => ({ node, paths: [...node.children], tilt: 0 })), wheelEls = kids("wheels"), trailEls = kids("trail"), riderEls = kids("riders").map((node) => ({ node }));
// put the children of a group in this order, moving as few as possible
function arrange(parent, nodes) { let at = parent.firstChild; for (const n of nodes) { if (n === at) at = at.nextSibling; else parent.insertBefore(n, at); } }
function shape(step, tilt) { if (step.tilt === tilt) return; step.tilt = tilt; T.stepPaths(tilt).forEach(([d, s], i) => { const p = step.paths[i]; p.setAttribute("d", d); if (s[0] === "r" && s[1] === "g") p.setAttribute("fill", s); }); }
const chainTo = (name, [a, b, c]) => { attr(name + "-a", "d", a); attr(name + "-b", "d", b); attr(name + "-c", "d", c); };
function paint1() {
  const t = is.travel, order = [];
  put("t", t, () => {
    let spinA = "", spinB = "";
    stepEls.forEach((step, i) => {
      const s = MODEL.wrap(t + i * M.pitch), p = MODEL.step(s), [tx, tz] = MODEL.trail(p); shape(step, p.tilt);
      step.node.setAttribute("transform", T.move(p.x, 0, p.z)); order.push({ ...T.rank(s), node: step.node });
      wheelEls[i].setAttribute("transform", T.move(p.x, 0, p.z)); trailEls[i].setAttribute("transform", T.move(tx, 0, tz));
      if (is.panel > 0) { spinA += T.spin(p.x, p.z, T.Y.wheel[1], M.chainR, -t / M.chainR); spinB += T.spin(tx, tz, T.Y.trail[1], M.trailR, -t / M.trailR); }
    });
    order.sort((a, b) => a.key - b.key); arrange(el.under, order.filter((o) => !o.front).map((o) => o.node)); arrange(el.over, order.filter((o) => o.front).map((o) => o.node));
    attr("marks-far", "d", T.handMarks(t, -1, "over"));
    if (is.panel <= 0) return;                                             // the rest is behind the closed panel
    attr("wheel-spin", "d", spinA); attr("trail-spin", "d", spinB);
    chainTo("chain", T.links(T.chainPins(t), 384, 26, 16, 9));
    for (const e of ["low", "high"]) { const c = T.mainCog(e, t); attr("cog-" + e + "-back", "d", c(364)); attr("cog-" + e, "d", c(376)); }
    const d = T.driven(t), q = (t * T.r1) / MODEL.R; chainTo("drive", T.links(d.pins, 501, 17, 11, 5));
    attr("gear-big-back", "d", d.big(484)); attr("gear-big", "d", d.big(496)); attr("gear-small-back", "d", d.small(484)); attr("gear-small", "d", d.small(496));
    attr("gear-big-bolts", "d", T.bolts(MODEL.ENDS.high, T.r1 * 0.62, 8, -q / T.r1, 496, 13)); attr("gear-small-bolts", "d", T.bolts(T.GB, T.r0 * 0.42, 4, -q / T.r0, 496, 7));
    attr("marks-under", "d", T.handMarks(t, -1, "under"));
    const h = t * T.HRATE; chainTo("grip", T.links(T.LINKAGE.pins(h), -508, 12, 8, 4)); let roll = "";
    T.ROLLERS.forEach(([a, b]) => { roll += T.spin(...a, -427, T.GRIP.r * 1.5, h / T.GRIP.r) + T.spin(...b, -427, T.GRIP.r * 1.5, -h / T.GRIP.r); }); attr("roll", "d", roll);
  });
  put("riders", [t, ...is.crowd, is.v].join(), () => {
    const live = people().sort((a, b) => b.i - a.i), used = new Set();
    for (const p of live) { const n = ((p.i % 16) + 16) % 16, r = riderEls[n]; used.add(n); r.node.setAttribute("transform", T.shift(p.x, 0, p.z + (1 - p.a) * 260)); const o = (p.shown * smooth(0, 1, p.a)).toFixed(3); if (r.o !== o) { r.o = o; r.node.style.opacity = o; r.node.style.display = ""; } }
    riderEls.forEach((r, n) => { if (!used.has(n) && r.o !== "0") { r.o = "0"; r.node.style.display = "none"; } });
    arrange(el.riders, live.map((p) => riderEls[((p.i % 16) + 16) % 16].node));
  });
  put("panel", is.panel.toFixed(4), () => ["panel-end", "panel-0", "panel-1", "panel-2", "panel-3", "rail-near"].forEach((n, i) => {
    const q = smooth(0, 1, clamp(is.panel * 1.6 - i * 0.12, 0, 1)), o = 1 - smooth(0.35, 1, q);
    el[n].style.display = o <= 0 ? "none" : ""; el[n].style.opacity = o; el[n].setAttribute("transform", n === "panel-end" ? T.shift(-620 * q, 0, 0) : T.shift(0, 460 * q, 0));
  }));
  if (is.panel < 1) attr("marks-near", "d", T.handMarks(t, 1, "over"));
}

// ---- Fig 2: the same steps, at the same moment
const steps2 = kids("steps2"), wheels2 = kids("wheels2"), trail2 = kids("trail2");
let watched = null;
function paint2() {
  const t = is.travel, n = steps2.length;
  put("t2", t, () => {
    const first = Math.ceil((CLOSE.from - t) / M.pitch), rows = []; let a = "", b = "";
    for (let j = first; j < first + n; j++) {
      const s = t + j * M.pitch, p = MODEL.step(Math.min(s, MODEL.RUN)), m = ((j % n) + n) % n, [tx, tz] = MODEL.trail(p);
      steps2[m].setAttribute("transform", T2.move(p.x, 0, p.z)); wheels2[m].setAttribute("transform", T2.move(p.x, 0, p.z)); trail2[m].setAttribute("transform", T2.move(tx, 0, tz));
      a += T2.spin(p.x, p.z, T2.Y.wheel[1], M.chainR, -t / M.chainR); b += T2.spin(tx, tz, T2.Y.trail[1], M.trailR, -t / M.trailR); rows.push({ s, node: steps2[m] });
    }
    arrange(el.steps2, rows.sort((p, q) => q.s - p.s).map((r) => r.node));
    attr("wheel-spin2", "d", a); attr("trail-spin2", "d", b);
    const i0 = Math.floor((CLOSE.from - t) / MODEL.LINK), pins = []; for (let i = i0 - (((i0 % 2) + 2) % 2); i * MODEL.LINK + t < CLOSE.to + 200; i++) { const p = MODEL.chain(t + i * MODEL.LINK); pins.push([p.x, p.z]); }
    chainTo("chain2", T2.links(pins, 384, 26, 16, 9, false));
    // the step to watch: followed from level until it has risen fully, then the next one
    const on = rows.filter((r) => r.s > M.low - 60 && r.s < M.low + M.pitch * 2.2).sort((p, q) => (want.dir < 0 ? p.s - q.s : q.s - p.s))[0]; watched = on ?? null;
    steps2.forEach((x) => x.toggleAttribute("data-on", on?.node === x));
  });
}

// ---- words
const fmt = (v, n) => v.toFixed(n).replace("-", "\u2212");
function words() {
  const w = load(), moving = Math.abs(is.v) > 0.004, kw = is.kw, name = !moving ? "stopped" : `${Math.abs(is.v).toFixed(2)} m/s ${is.v > 0 ? "up" : "down"}`, n = Math.round(w.riders);
  const motor = !moving ? "motor off" : kw < -0.05 ? `holding back ${Math.abs(kw).toFixed(1)} kW` : `motor ${Math.max(0, kw).toFixed(1)} kW`;
  put("read1", `${name} · ${n} riding · ${motor}`, (v) => { read1.textContent = v; });
  if (watched) { const r = MODEL.lift(watched.s) / 10, gap = MODEL.gap(watched.s) / 10; put("read2", `tracks ${gap.toFixed(0)} cm apart · step raised ${r.toFixed(0)} cm`, (v) => { read2.textContent = v; }); }
  put("speed", moving ? `${Math.abs(is.v).toFixed(2)} m/s` : "0 m/s", (v) => { $("#es-speed").textContent = v; });
  put("hour", moving ? (Math.round(MODEL.perHour(is.v, want.level / 8) / 10) * 10).toLocaleString("en-AU") : "0", (v) => { $("#es-hour").textContent = v; });
  put("board", String(n), (v) => { $("#es-board").textContent = v; });
  put("motor", !moving ? "0 kW" : `${fmt(Math.abs(kw) < 0.05 ? 0 : kw, 1)} kW`, (v) => { $("#es-power").textContent = v; });
  put("says", !moving ? "The brake holds the steps." : kw < -0.05 ? "The riders push the steps down, so the motor holds them back." : want.level === 0 ? "This only overcomes friction." : is.v > 0 ? "This lifts the riders and overcomes friction." : "The riders' weight does part of the work.", (v) => { $("#es-says").textContent = v; });
  put("hint", want.dir ? "Click or space to stop" : "Click or space to start", (v) => { hint1.textContent = v; });
  const lamp = !moving && want.dir === 0 ? "stop" : want.dir > 0 ? "up" : want.dir < 0 ? "down" : "stop"; put("lamp", lamp, (v) => lamps.forEach((l) => l.toggleAttribute("data-on", l.dataset.lamp === v)));
}

// ---- running
const render = () => { paint1(); paint2(); words(); };
function tick(stamp) {
  const dt = last ? Math.min((stamp - last) / 1000, 1 / 30) : 1 / 60; last = stamp; frame = 0;
  advance(dt, still.matches);
  if (seen1) paint1(); if (seen2) paint2(); words();
  const busy = is.v !== 0 || want.dir !== 0 || intro !== null || is.panel !== (want.open ? 1 : 0) || is.crowd.some((a, i) => a !== (MODEL.taken(i, want.level) ? 1 : 0)) || Math.abs(is.kw) > 0.001;
  if ((seen1 || seen2) && busy && !still.matches && !held) frame = requestAnimationFrame(tick); else last = 0;
}
const run = () => { if (!frame && !held && (seen1 || seen2)) { last = 0; frame = requestAnimationFrame(tick); } };
function controls() { for (const x of dirs) x.checked = +x.value === want.dir; level.value = want.level; panelBox.checked = !want.open; $("#es-riders-out").textContent = want.level === 0 ? "nobody" : want.level === 8 ? "every step" : `${want.level} in every 8 steps`; }
const act = (fn) => { intro = null; fn(); controls(); run(); };
// with motion turned down, each press moves the steps on by one link
const going = (d) => act(() => { want.dir = d; if (still.matches) is.travel += d * MODEL.LINK; status.textContent = d > 0 ? "Going up" : d < 0 ? "Going down" : "Stopping"; });
let lastDir = 1; const toggle = () => { if (want.dir) { lastDir = want.dir; going(0); } else going(lastDir); };
for (const x of dirs) x.addEventListener("change", () => going(+x.value));
level.addEventListener("input", () => act(() => { want.level = +level.value; }));
panelBox.addEventListener("change", () => act(() => { want.open = !panelBox.checked; status.textContent = want.open ? "Side panels off" : "Side panels on"; }));
for (const s of [s1, s2]) {
  s.addEventListener("click", toggle);
  s.addEventListener("keydown", (ev) => {
    const key = ev.key; if (![" ", "Enter", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "p", "P"].includes(key) || ev.ctrlKey || ev.metaKey || ev.altKey) return; ev.preventDefault();
    if (key === " " || key === "Enter") { if (!ev.repeat) toggle(); } else if (key === "ArrowUp") going(1); else if (key === "ArrowDown") going(-1);
    else if (key === "p" || key === "P") act(() => { want.open = !want.open; }); else act(() => { want.level = clamp(want.level + (key === "ArrowRight" ? 1 : -1), 0, 8); });
  });
}
for (const [node, set] of [[s1, (v) => { if (v && !seen1 && intro === -1) intro = 0; seen1 = v; }], [s2, (v) => { seen2 = v; }]]) new IntersectionObserver((l) => { set(l[l.length - 1].isIntersecting); run(); }, { rootMargin: "60px 0px" }).observe(node);
still.addEventListener?.("change", run);
// it opens with its panels on, then takes them off
if (!still.matches) { want.open = false; is.panel = 0; intro = -1; } else { is.v = 0; want.dir = 0; }
controls(); is.kw = load().watts / 1000; render();

// for stepping it by hand, or recording it frame by frame
window.howItWorks = {
  advance(seconds) { const n = Math.max(1, Math.ceil(seconds * 240 - 1e-6)); for (let i = 0; i < n; i++) advance(seconds / n, false); },
  render, stop() { held = true; intro = null; if (frame) cancelAnimationFrame(frame); frame = 0; last = 0; }, play() { held = false; run(); },
  setDirection(d, now) { act(() => { want.dir = Math.sign(d); if (now) is.v = want.dir * M.speed; }); }, setRiders(n, now) { act(() => { want.level = clamp(Math.round(n), 0, 8); if (now) is.crowd = is.crowd.map((_, i) => (MODEL.taken(i, want.level) ? 1 : 0)); }); },
  setPanel(on, now) { act(() => { want.open = !on; if (now) is.panel = on ? 0 : 1; }); }, setTravel(mm) { is.travel = mm; }, state: () => ({ ...want, ...is, ...load() }),
};
