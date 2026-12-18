const T = makeDeck(k, G, P1, MODEL), Q = makeGroove(k, G, P2, MODEL), R = MODEL.R;
const $ = (s) => document.querySelector(s), still = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const s1 = $(".rp-stage"), s2 = $(".gr-stage"), g1 = (n) => s1.querySelector(`[data-${n}]`), g2 = (n) => s2.querySelector(`[data-${n}]`);
const gSpin = g1("spin"), gBack = g1("belt-back"), gBelt = g1("belt"), gCap = g1("cap"), gArm = g1("arm"), gCue = g1("cue"), gLever = g1("lever"), gKnob = g1("knob"), shA = g1("shadow"), shB = g1("shadow-deck");
const gVinyl = g2("vinyl"), gRod = g2("rod"), gNeedle = g2("needle"), gMagnet = g2("magnet"), handL = g2("hand-l"), handR = g2("hand-r");
const read1 = s1.closest(".iso-plate").querySelector("[data-readout]"), read2 = s2.closest(".iso-plate").querySelector("[data-readout]"), status = $("[data-status]");
const playBtn = $("#rp-play"), timeIn = $("#rp-time"), soundBtn = $("#rp-sound"), steps = [...document.querySelectorAll("[data-step]")], speeds = [...document.querySelectorAll("[name=rp-speed]")], chans = [...document.querySelectorAll("[name=gr-chan]")];

// what is asked for, and where things are
const want = { on: false, rpm: MODEL.LP, min: 0, chan: "both" };
const is = { rpm: 0, belt: MODEL.LP, theta: 0, travel: 60, motor: 0.5, beta: MODEL.REST, up: 0, vb: 0, knob: -0.75, min: 0, left: 1, right: 1, roll: 0, live: 0 };
let touring = !still.matches, tourAt = 0, tourStep = 0, seen1 = false, seen2 = false, frame = 0, last = 0, drawn = {};
const SLOW = 1000;                                                // Fig 2 runs a thousand times slower than the music
const down = () => want.on && is.up < 0.004 && Math.abs(is.beta - goal()) < 0.004;
const goal = () => (want.on ? MODEL.armAngle(MODEL.radiusAt(is.min)) : MODEL.REST);
const settled = () => !want.on && is.rpm < 0.02 && is.up < 0.002 && Math.abs(is.beta - MODEL.REST) < 0.001;
const put = (key, value, write) => { if (drawn[key] !== value) { drawn[key] = value; write(); } };

function advance(dt, calm) {
  const e = (tau) => (calm ? 1 : 1 - Math.exp(-dt / tau));
  is.rpm += ((want.on ? want.rpm : 0) - is.rpm) * e(want.on ? 0.45 : 0.8); if (Math.abs(is.rpm - (want.on ? want.rpm : 0)) < 0.01) is.rpm = want.on ? want.rpm : 0;
  is.belt += (want.rpm - is.belt) * e(0.25);
  is.knob += ((want.on ? (want.rpm > 40 ? 0.75 : 0) : -0.75) - is.knob) * e(0.09);
  const turn = (is.rpm / 60) * 2 * Math.PI * dt;
  if (!calm) { is.theta += turn; is.travel += turn * R.platter * R.U; is.motor += (turn * R.platter) / MODEL.pulleyRadius(Math.max(20, is.belt)); }
  // the arm: lift, swing, lower. The needle never drags across the record
  if (Math.abs(is.min - want.min) > 0.02 && is.up > 0.97) is.min = want.min;
  const far = is.beta !== goal() || Math.abs(is.min - want.min) > 0.02;
  if (calm) { is.min = want.min; is.beta = goal(); is.up = 0; }
  else {
    const lift = far ? 1 : 0, rate = dt / (lift ? 0.28 : 0.5);
    is.up = lift ? Math.min(1, is.up + rate) : Math.max(0, is.up - rate);
    if (is.up > 0.97 && far) { const w = 9.5; is.vb += (w * w * (goal() - is.beta) - 2 * w * is.vb) * dt; is.beta += is.vb * dt; if (Math.abs(goal() - is.beta) < 0.0015 && Math.abs(is.vb) < 0.04) { is.beta = goal(); is.vb = 0; } }
    if (down()) { is.min = Math.min(R.side, is.min + ((dt / 60) * is.rpm) / MODEL.LP); want.min = is.min; is.beta = goal(); if (is.min >= R.side) want.on = false; }
  }
  // Fig 2: the groove rolls past while the needle is down
  const playing = down() && is.rpm > 5;
  is.live += ((playing ? 1 : 0) - is.live) * e(0.12); if (is.live < 0.002 && !playing) is.live = 0;
  is.left += ((want.chan === "right" ? 0 : 1) - is.left) * e(0.16); is.right += ((want.chan === "left" ? 0 : 1) - is.right) * e(0.16);
  if (!calm) is.roll += (MODEL.grooveSpeed(MODEL.radiusAt(is.min), is.rpm) * 1e6 * dt * is.live) / SLOW;
}
function paint1() {
  const f = (v, n = 3) => v.toFixed(n);
  put("spin", f((is.theta * 180) / Math.PI % 360, 2), () => gSpin.setAttribute("transform", `rotate(${drawn.spin})`));
  put("belt", f(is.travel, 2) + f(is.belt), () => { const b = T.belt(is.belt, is.travel); gBack.innerHTML = b.back; gBelt.innerHTML = b.front; gCap.innerHTML = T.pulley(is.motor).cap; });
  const up = smooth(0, 1, is.up);
  put("arm", f(is.beta, 4) + f(up), () => { const a = T.arm(is.beta, up); gArm.innerHTML = a.svg; shA.setAttribute("d", a.shadow); shB.setAttribute("d", a.deckShadow); gCue.innerHTML = T.cue(up); gLever.innerHTML = T.lever(up); });
  put("knob", f(is.knob), () => { gKnob.innerHTML = T.knob(is.knob); });
}
function paint2() {
  const speed = MODEL.grooveSpeed(MODEL.radiusAt(is.min), want.rpm), wave = MODEL.waveLength(speed), L = is.left < 0.004 ? 0 : is.left, Rr = is.right < 0.004 ? 0 : is.right;
  put("groove", [is.roll, wave, L, Rr, is.live].map((v) => v.toFixed(2)).join(), () => {
    gVinyl.innerHTML = Q.vinyl(is.roll, wave, L, Rr);
    const c = Q.seat(wave, is.roll, L, Rr), v = Q.lever(c), swing = -Math.cos((2 * Math.PI * is.roll) / wave) * is.live;   // a coil answers to how fast the magnet moves
    gRod.innerHTML = v.rod; gNeedle.innerHTML = v.front; gMagnet.innerHTML = v.magnet;
    handL.innerHTML = Q.dial("l", swing * L); handR.innerHTML = Q.dial("r", swing * Rr);
  });
  for (const [n, on] of [["l", L], ["r", Rr]]) put("coil" + n, on > 0.5 && is.live > 0.5, () => s2.querySelectorAll(`[data-coil="${n}"],[data-wire="${n}"]`).forEach((el) => el.toggleAttribute("data-on", drawn["coil" + n])));
}
const clock = (m) => `${Math.floor(m)}:${String(Math.floor((m * 60) % 60)).padStart(2, "0")}`;
function words() {
  const r = MODEL.radiusAt(is.min), speed = MODEL.grooveSpeed(r, want.rpm), name = want.rpm > 40 ? "45 rpm" : "33⅓ rpm";
  const t1 = settled() ? "stopped" : !want.on ? "putting the arm back" : down() ? `${clock(is.min)} · ${name} · groove at ${(speed * 100).toFixed(0)} cm/s` : is.up > 0.02 && Math.abs(is.beta - goal()) > 0.003 ? "arm swinging over" : "lowering the needle";
  put("t1", t1, () => { read1.textContent = t1; });
  const which = { both: "both walls", left: "left wall only", right: "right wall only" }[want.chan], t2 = is.live > 0.5 ? `${which} · one wave is ${(MODEL.waveLength(speed) / 1000).toFixed(2)} mm` : "waiting for the needle";
  put("t2", t2, () => { read2.textContent = t2; });
  const st = settled() ? "" : !down() ? (want.on ? "cue" : "") : tourStep >= 2 && touring ? "signal" : "read", shown = want.on && is.rpm < want.rpm * 0.85 ? "spin" : st;
  put("step", shown, () => steps.forEach((x) => (x.dataset.step === shown ? x.setAttribute("aria-current", "step") : x.removeAttribute("aria-current"))));
  put("btn", want.on, () => { playBtn.textContent = want.on ? "Stop" : "Play"; });
  put("out", is.min.toFixed(2) + want.min.toFixed(2) + want.rpm, () => { if (document.activeElement !== timeIn || Math.abs(is.min - want.min) < 0.02) timeIn.value = want.min; const rr = MODEL.radiusAt(want.min), v = MODEL.grooveSpeed(rr, want.rpm); $("#rp-time-out").textContent = `${clock(want.min)} of ${R.side}:00`; $("#rp-groove").textContent = `${(v * 100).toFixed(0)} cm/s`; $("#rp-wave").textContent = `${(MODEL.waveLength(v) / 1000).toFixed(2)} mm`; $("#rp-radius").textContent = `${(rr / 10).toFixed(1)} cm`; $("#rp-hz").textContent = `${Math.round((1000 * want.rpm) / MODEL.LP).toLocaleString("en-AU")} Hz`; });
}
// with nobody touching it: play, step to the middle, show each channel, finish
const TOUR = [[0.9, () => { want.min = 0; want.chan = "both"; want.on = true; }], [7.5, () => { want.min = 17; }], [6.5, () => { want.chan = "left"; }], [4, () => { want.chan = "right"; }], [4, () => { want.chan = "both"; }], [3, () => { want.on = false; }], [4.2, () => {}]];
function tick(stamp) {
  const dt = last ? Math.min((stamp - last) / 1000, 1 / 30) : 1 / 60;
  last = stamp; frame = 0;
  if (touring) { tourAt += dt; if (tourAt > TOUR[tourStep][0]) { TOUR[tourStep][1](); tourAt = 0; tourStep = (tourStep + 1) % TOUR.length; controls(); } }
  const n = Math.max(1, Math.ceil(dt * 240)); for (let i = 0; i < n; i++) advance(dt / n, still.matches);
  if (seen1) paint1(); if (seen2) paint2(); words(); music();
  if ((seen1 || seen2) && (touring || !settled() || is.live > 0) && !still.matches) frame = requestAnimationFrame(tick); else last = 0;
}
const run = () => { if (!frame && (seen1 || seen2)) { last = 0; frame = requestAnimationFrame(tick); } };
function controls() { for (const x of speeds) x.checked = +x.value > 40 === want.rpm > 40; for (const x of chans) x.checked = x.value === want.chan; }
function act(fn) { touring = false; fn(); controls(); run(); }
const toggle = () => act(() => { want.on = !want.on; if (want.on && want.min >= R.side - 0.05) want.min = 0; status.textContent = want.on ? "Playing" : "Stopped"; });
const move = (m) => act(() => { want.min = clamp(m, 0, R.side - 0.05); });
playBtn.addEventListener("click", toggle); s1.addEventListener("click", toggle);
timeIn.addEventListener("input", () => move(+timeIn.value));
for (const x of speeds) x.addEventListener("change", () => act(() => { want.rpm = +x.value > 40 ? 45 : MODEL.LP; }));
for (const x of chans) x.addEventListener("change", () => act(() => { want.chan = x.value; want.on = true; }));
const nextChan = () => act(() => { want.chan = { both: "left", left: "right", right: "both" }[want.chan]; want.on = true; });
s2.addEventListener("click", nextChan);
s1.addEventListener("keydown", (ev) => { if (ev.key === " " || ev.key === "Enter") { ev.preventDefault(); if (!ev.repeat) toggle(); } else if (ev.key === "ArrowRight" || ev.key === "ArrowLeft") { ev.preventDefault(); move(want.min + (ev.key === "ArrowRight" ? 1 : -1) * (ev.shiftKey ? 5 : 1)); } });
s2.addEventListener("keydown", (ev) => { if (ev.key === " " || ev.key === "Enter") { ev.preventDefault(); if (!ev.repeat) nextChan(); } });
for (const [el, set] of [[s1, (v) => { seen1 = v; }], [s2, (v) => { seen2 = v; }]]) new IntersectionObserver((l) => { set(l[l.length - 1].isIntersecting); run(); }, { rootMargin: "80px 0px" }).observe(el);

// ---- sound: a short loop written for this page, made in the browser. Its pitch follows the platter, so 45 plays it fast and high
let audio = null, tape = null, gain = null, voice = false;
function compose(ctx) {
  const rate = ctx.sampleRate, beat = 60 / 84, len = beat * 16, buf = ctx.createBuffer(2, Math.floor(len * rate), rate), L = buf.getChannelData(0), Rr = buf.getChannelData(1), hz = (n) => 440 * 2 ** ((n - 69) / 12);
  const note = (n, at, dur, vol, pan, bass) => { const f = hz(n), a = Math.floor(at * rate), m = Math.floor((dur + 0.9) * rate); for (let i = 0; i < m; i++) { const t = i / rate, env = Math.min(1, t / 0.008) * Math.exp(-t / (bass ? 0.9 : 0.75)) * (t > dur ? Math.exp(-(t - dur) * 7) : 1), w = 2 * Math.PI * f * t, x = (bass ? Math.sin(w) + 0.25 * Math.sin(2 * w) : Math.sin(w + 1.1 * Math.exp(-t * 5) * Math.sin(2 * w)) + 0.18 * Math.sin(w * 4) * Math.exp(-t * 9)) * env * vol, j = (a + i) % L.length; L[j] += x * (1 - pan); Rr[j] += x * pan; } };
  [[50, [65, 69, 72, 76]], [43, [65, 69, 71, 76]], [48, [64, 67, 71, 74]], [45, [61, 67, 70, 76]]].forEach(([b, c], bar) => {
    const t = bar * 4 * beat; note(b - 12, t, beat * 1.6, 0.3, 0.5, true); note(b - 5, t + beat * 2.5, beat * 1.1, 0.22, 0.5, true);
    c.forEach((n, i) => { note(n, t + i * 0.018, beat * 1.3, 0.1, 0.25 + i * 0.16); note(n, t + beat * 2.5 + i * 0.012, beat * 0.5, 0.07, 0.75 - i * 0.16); });
    [c[3] + 12, c[2] + 12, c[1] + 12].forEach((n, i) => note(n, t + beat * (1.5 + i * 0.75), beat * 0.5, 0.055, i % 2 ? 0.2 : 0.8));
  });
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < L.length; i++) { const h = (rnd() - 0.5) * 0.004; L[i] += h; Rr[i] += h; }
  for (let c = 0; c < 70; c++) { const p = Math.floor(rnd() * (L.length - 90)), v = 0.05 * rnd(), ch = rnd() > 0.5 ? L : Rr; for (let i = 0; i < 60; i++) ch[p + i] += v * Math.exp(-i / 9) * (rnd() - 0.5) * 2; }
  return buf;
}
function music() {
  if (!tape) return;
  const play = voice && (seen1 || seen2) && down() ? 1.7 * clamp(is.rpm / 20, 0, 1) : 0;
  gain.gain.setTargetAtTime(play, audio.currentTime, 0.03); tape.playbackRate.setTargetAtTime(Math.max(0.02, is.rpm / MODEL.LP), audio.currentTime, 0.02);
}
soundBtn.addEventListener("change", () => {
  voice = soundBtn.checked;
  if (voice && !audio) { try { audio = new AudioContext(); gain = audio.createGain(); gain.gain.value = 0; tape = audio.createBufferSource(); tape.buffer = compose(audio); tape.loop = true; tape.connect(gain).connect(audio.destination); tape.start(); } catch { soundBtn.checked = voice = false; return; } }
  audio.resume(); if (!want.on) act(() => { want.on = true; }); else music();
});
document.addEventListener("visibilitychange", () => { if (audio && document.hidden) gain.gain.setTargetAtTime(0, audio.currentTime, 0.03); });

// keep the reader's settings if the page is updated while it is open
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ min: want.min, rpm: want.rpm, chan: want.chan, on: want.on, mine: !touring }));
hot?.ready?.((d) => { if (d?.mine) act(() => Object.assign(want, { min: d.min, rpm: d.rpm, chan: d.chan, on: d.on })); });
controls(); words();
