const T = PARTS.makeParts(k, G, P), $ = (q) => document.querySelector(q), stage = $(".nw-stage"), layer = (n) => stage.querySelector(`[data-${n}]`);
const gSlices = layer("slices"), gPegs = layer("pegs"), gFlap = layer("flap"), gTiles = layer("tiles"), gReader = layer("reader"), gRods = layer("rods"), gKnob = layer("knob"), gMag = layer("mag");
const readout = $("[data-readout]"), status = $("[data-status]"), rows = $("#nw-rows"), temp = $("#nw-temp"), nextBtn = $("#nw-next"), steps = [...document.querySelectorAll("[data-step]")], starts = [...document.querySelectorAll("[name=nw-start]")];
const still = matchMedia("(prefers-reduced-motion: reduce)"), TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const LONG = { read: 0.75, score: 0.55, spin: 1.9, won: 0.4, write: 0.5, done: 1.8 };   // seconds each step takes
const say = (w) => (w === "." ? "full stop" : w);

const set = { start: "cat", temp: 0.7 };
let warmth = 0.7, words = [], place = "cat", phase = "ready", t = 0, turn = 0, turn0 = 0, travel = 0, won = -1, frozen = null, bend = 0, coming = null, queued = false;
let touring = !still.matches, rest = 0, runs = 0, visible = false, frame = 0, last = 0, own = true, count = null;
const TOUR = [0.7, 0.2, 1.5, 0.9];

const list = () => (place ? MODEL.PLACES[place] : []), odds = () => frozen ?? (place ? MODEL.chances(place, warmth) : []);
const endX = () => words.reduce((x, w) => x + tileWidth(w) + GAP, RAIL.x0), tell = (s) => { if (!touring) status.textContent = s; };
const said = () => words.join(" ").replace(/ ([.!])$/, "$1");
function go(p) { phase = p; t = 0; if (p === "read") count = null; mark(); }
function begin(start) { set.start = start; words = [...MODEL.STARTS[start]]; place = start; frozen = null; won = -1; coming = null; queued = false; tiles(); go("read"); controls(); }

// the whole machine moves from this one clock
function advance(dt) {
  t += dt; warmth += (set.temp - warmth) * (1 - Math.exp(-dt / 0.09)); if (Math.abs(set.temp - warmth) < 0.004) warmth = set.temp;
  if (phase === "read" && t >= LONG.read) go("score");
  else if (phase === "score" && t >= LONG.score) { go("ready"); rest = 0; if (queued) { queued = false; spin(); } }
  else if (phase === "ready") { rest += dt; if (touring && rest > 0.35) spin(); }
  else if (phase === "spin") {
    const u = clamp(t / LONG.spin, 0, 1); turn = turn0 + travel * (1 - (1 - u) ** 2.6);
    if (u >= 1) { won = MODEL.sliceAt(frozen, (((-turn / TAU) % 1) + 1) % 1); go("won"); const w = say(list()[won][0]); tell(`The wheel stopped on ${w === "full stop" ? "a full stop" : w}.`); }
  } else if (phase === "won" && t >= LONG.won) { coming = { word: list()[won][0], to: endX() }; tiles(); go("write"); }
  else if (phase === "write" && t >= LONG.write) {
    words.push(coming.word); place = list()[won][2]; coming = null; won = -1; frozen = null; tiles();
    if (place) go("read"); else { go("done"); tell(`The finished sentence is: ${said()}`); }
  } else if (phase === "done" && t >= LONG.done && touring) { runs++; set.temp = TOUR[runs % TOUR.length]; begin(runs % 3 === 2 ? "email" : "cat"); }
  bend = Math.max(T.push(turn), bend * Math.exp(-dt / 0.02));       // a peg bends the pointer, which springs back once it slips past
}
function spin() {
  if (phase === "done") { begin(set.start); if (still.matches) settle(); return; }
  if (phase !== "ready") { queued = phase === "read" || phase === "score"; return; }
  frozen = MODEL.chances(place, set.temp); warmth = set.temp; turn %= TAU; turn0 = turn;
  travel = TAU * (2 + Math.random());                               // where it stops is drawn evenly round the whole turn
  go("spin");
  if (still.matches) settle();
}
function settle() { for (let i = 0; i < 12 && !["ready", "done"].includes(phase); i++) advance(2); render(); }

// ---- drawing
const memo = {}, once = (key, v, f) => { if (memo[key] !== v) { memo[key] = v; f(); } };
let standing = [];
function tiles() {
  let x = RAIL.x0, out = "";
  for (const w of words) { out += `<g data-tile="${x.toFixed(2)}" transform="${T.move([x, 0, 0])}">${T.tile(w, false)}</g>`; x += tileWidth(w) + GAP; }
  gTiles.innerHTML = out + (coming ? `<g data-coming>${T.tile(coming.word, true)}</g>` : "");
  gMag.innerHTML = out;
  standing = [...gTiles.querySelectorAll("[data-tile]")].map((e, i) => ({ e, x: +e.dataset.tile, w: tileWidth(words[i]) }));
}
function render() {
  const p = odds(), names = list().map((c) => c[0]), scores = list().map((c) => c[1]);
  const open = phase === "read" ? 0 : phase === "score" ? smooth(0.12, LONG.score, t) : 1, up = phase === "read" ? 0 : phase === "score" ? smooth(0, 0.4, t) : 1;
  if (!place || open === 0) once("slices", "none", () => { gSlices.innerHTML = ""; });
  else once("slices", `${place} ${p.map((v) => v.toFixed(4))} ${open.toFixed(3)} ${won}`, () => { gSlices.innerHTML = T.slices(names, p, open, won); });
  gSlices.setAttribute("transform", `rotate(${((turn * 180) / Math.PI).toFixed(2)})`);
  once("pegs", (turn % (TAU / PARTS.PEGS)).toFixed(4), () => { gPegs.innerHTML = T.pegs(turn % (TAU / PARTS.PEGS)); });
  once("flap", bend.toFixed(3), () => { gFlap.innerHTML = T.flapper(bend); });
  once("knob", warmth.toFixed(3), () => { gKnob.innerHTML = T.knob(warmth); });
  once("rods", `${phase === "done"} ${place} ${up.toFixed(3)}`, () => { gRods.innerHTML = T.rods(phase === "done" ? [] : scores, up); });
  if (coming) { const u = 1 - (1 - clamp(t / LONG.write, 0, 1)) ** 3; gTiles.querySelector("[data-coming]")?.setAttribute("transform", T.move([mix(PARTS.TOWER.x + 2, coming.to, u), 0, 0])); }
  // the lens sweeps the sentence, then goes back to the start of the rail
  const home = -188, far = endX() - 8, turnAt = LONG.read * 0.78, back = (s) => mix(far, home, smooth(turnAt, LONG.read + 0.3, s));
  const lx = phase === "read" ? (t < turnAt ? mix(home, far, smooth(0, turnAt, t)) : back(t)) : phase === "score" ? back(LONG.read + t) : home;
  gReader.setAttribute("transform", T.move([lx, 0, 0]));
  for (const s of standing) s.e.toggleAttribute("data-on", phase === "read" && lx > s.x - 2 && lx < s.x + s.w + 2);
  const o = T.at([0, 0, 0]), q = T.at([lx, 0, 0]), c = T.lensAt, ZOOM = 1.45;      // the lens shows the same tiles, larger
  gMag.setAttribute("transform", `translate(${(c[0] - ZOOM * (c[0] + q[0] - o[0])).toFixed(2)} ${(c[1] - ZOOM * (c[1] + q[1] - o[1])).toFixed(2)}) scale(${ZOOM})`);
  const body = said(), fresh = won >= 0 ? list()[won][0] : "";
  once("said", `${body}|${fresh}`, () => { $("#nw-said").textContent = body; $("#nw-new").textContent = fresh ? (/^[.!]$/.test(fresh) ? fresh : ` ${fresh}`) : ""; });
  table(p, names, scores); talk(p, names);
}
const percent = (v) => (v >= 0.995 ? "100%" : v >= 0.01 ? `${Math.round(v * 100)}%` : v >= 0.001 ? `${(v * 100).toFixed(1)}%` : v > 0 ? "under 0.1%" : "0%");
function table(p, names, scores) {
  const show = phase === "read" || phase === "done" ? [] : names;
  once("rows", `${show.join()} ${won} ${p.map((v) => v.toFixed(3))} ${count?.join() ?? ""}`, () => {
    let out = ""; for (let i = 0; i < 8; i++) out += show[i] === undefined ? `<tr class="nw-none"><td>&nbsp;</td><td></td><td class="w"></td><td></td></tr>` : `<tr data-won="${i === won ? 1 : 0}"><td>${say(names[i])}</td><td>${scores[i].toFixed(1)}</td><td class="w"><span class="nw-bar"><i style="width:${(p[i] * 70).toFixed(1)}%"></i>${percent(p[i])}</span></td><td>${count ? count[i] : "–"}</td></tr>`;
    rows.innerHTML = out;
  });
}
function talk(p, names) {
  const top = p.indexOf(Math.max(...p)), s = phase === "ready" ? `likeliest: ${say(names[top])}, ${percent(p[top])}` : won >= 0 ? `${say(names[won])}, a ${percent(p[won])} chance` : { read: "reading every word so far", score: "scoring what could come next", spin: "spinning", done: "finished" }[phase];
  once("talk", s, () => { readout.textContent = s; });
}
function mark() { const on = phase === "ready" || phase === "won" ? "spin" : phase; for (const e of steps) { if (e.dataset.step === on) e.setAttribute("aria-current", "step"); else e.removeAttribute("aria-current"); } nextBtn.textContent = phase === "done" ? "Start again" : "Next word"; }

// ---- loop and controls
const busy = () => touring || !["ready", "done"].includes(phase) || warmth !== set.temp || bend - T.push(turn) > 0.002;
function tick(now) { const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60; last = now; frame = 0; advance(dt); render(); if (busy() && visible && own) frame = requestAnimationFrame(tick); else last = 0; }
const run = () => { if (!frame && visible && own) { last = 0; frame = requestAnimationFrame(tick); } };
function controls() {
  temp.value = set.temp; $("#nw-temp-out").textContent = set.temp.toFixed(1); starts.forEach((e) => { e.checked = e.value === set.start; });
  $("#nw-mood").textContent = set.temp < 0.05 ? "Always the top word." : set.temp <= 0.4 ? "Safe and predictable." : set.temp <= 1 ? "A bit of variety." : set.temp <= 1.5 ? "Loose and surprising." : "Nearly anything goes.";
}
const mine = () => { touring = false; };
function next() { mine(); spin(); run(); }
nextBtn.addEventListener("click", next); stage.addEventListener("click", next);
function heat(v) { mine(); set.temp = clamp(Math.round(v * 10) / 10, 0, 2); count = null; controls(); if (still.matches) { warmth = set.temp; render(); } run(); }
temp.addEventListener("input", () => heat(+temp.value));
starts.forEach((e) => e.addEventListener("change", () => { mine(); begin(e.value); if (still.matches) settle(); run(); }));
stage.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!e.repeat) next(); } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); heat(set.temp + (e.key === "ArrowRight" ? 0.1 : -0.1)); } });
$("#nw-hundred").addEventListener("click", () => {
  mine(); if (phase === "done") begin(set.start);
  if (phase === "read" || phase === "score") go("ready");
  const p = frozen ?? MODEL.chances(place, set.temp); count = p.map(() => 0); for (let i = 0; i < 100; i++) count[MODEL.sliceAt(p, Math.random())]++;
  render(); run(); tell(`In 100 spins: ${list().map((c, i) => `${say(c[0])} ${count[i]}`).join(", ")}.`);
});
new IntersectionObserver((l) => { visible = l[l.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "80px 0px" }).observe(stage);
controls(); words = [...MODEL.STARTS.cat]; tiles(); go("ready"); rest = -0.6; render();
window.howItWorks = { advance, render, spin, begin, stop() { own = false; touring = false; cancelAnimationFrame(frame); frame = 0; }, play() { own = true; run(); }, setTemperature(v) { set.temp = v; controls(); }, state: () => ({ phase, t, words: said(), won }) };
