const D = __DATA__;
const P = D.P;
const U = D.U;
const stage = document.querySelector(".sl-stage");
const svg = stage.querySelector("svg");
const [readout, readout2] = document.querySelectorAll("[data-readout]");
const status = document.querySelector("[data-status]");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const MODEL = { LOCO, crossheadX, returnPin, valveMid, crankpin, gear, linkCurve };
const poseOf = makePose(MODEL, P, translateAlong, U, { weighshaft: D.weighshaft, lever: D.lever, regulator: D.regulator, tenderAxles: D.tenderAxles, tenderZ: D.tenderR });

// Every element a pose touches, by id.
const byId = new Map();
for (const node of svg.querySelectorAll("[data-k]")) {
  const id = node.dataset.k;
  if (!byId.has(id)) byId.set(id, []);
  byId.get(id).push(node);
}
const sleepers = Array.from({ length: D.sleepers }, (_, i) => [...svg.querySelectorAll(`[data-slp="${i}"]`)]);
const stones = svg.querySelector('[data-k="stones"]');
const tints = Object.fromEntries([...svg.querySelectorAll("[data-tint]")].map((node) => [node.dataset.tint, node]));
const lrect = (x0, x1, z0, z1) => `M${(x0 * U).toFixed(2)} ${(z0 * U).toFixed(2)}H${(x1 * U).toFixed(2)}V${(z1 * U).toFixed(2)}H${(x0 * U).toFixed(2)}Z`;

// ---------- state
const BOILER = LOCO.atm + LOCO.boilerBar * 0.92; // steam chest with the regulator wide open
const MASS = 80e3;
const S = {
  th: 0, thT: 0, dist: 0, v: 0,
  gear: { x: D.gear0, v: 0 }, gearTarget: D.gear0,
  reg: { x: 0, v: 0 }, regTarget: 0,
  brake: 0,
  g: null, cyc: null, cycKey: "", te: 0,
  lastPorts: null, beats: [],
};
const cycleFor = (gearValue, regValue) => {
  const rho = gearValue * LOCO.dieMax;
  const dir = gearValue >= 0 ? 1 : -1;
  const key = `${rho.toFixed(3)}|${regValue.toFixed(2)}`;
  if (key !== S.cycKey) {
    S.cycKey = key;
    S.cyc = cycle(rho, LOCO.atm + Math.max(0, regValue) * (BOILER - LOCO.atm), dir);
    S.te = tractive(S.cyc);
  }
  return S.cyc;
};

// ---------- tour: start, notch up, shut off and stop, reverse, back up, stop
const TOUR = [
  [0, { gear: 1, reg: 0, brake: 0 }],
  [1.6, { gear: 1, reg: 1, brake: 0 }],
  [10, { gear: 0.42, reg: 1, brake: 0 }],
  [17, { gear: 0.42, reg: 0, brake: 1 }],
  [24, { gear: -1, reg: 0, brake: 1 }],
  [26, { gear: -1, reg: 0.85, brake: 0 }],
  [32, { gear: -1, reg: 0, brake: 1 }],
  [38, { gear: 1, reg: 0, brake: 1 }],
];
const TOUR_LEN = 41;
const tourAt = (t) => {
  const u = t % TOUR_LEN;
  let cur = TOUR[0][1];
  for (const [at, step] of TOUR) if (u >= at) cur = step;
  return cur;
};
let touring = !still.matches;
let tourClock = 0;
let idleTimer = 0;
function takeOver() {
  if (touring) {
    touring = false;
    S.gearTarget = S.gear.x;
    S.regTarget = S.reg.x > 0.5 ? 1 : 0;
    S.brake = 0;
  }
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (!still.matches) {
      touring = true;
      tourClock = 0;
      run();
    }
  }, 9000);
}

// ---------- drawing
function apply(list) {
  for (const [id, attr, value] of list) {
    const nodes = byId.get(id);
    if (!nodes) continue;
    for (const node of nodes) node.setAttribute(attr, value);
  }
}
const mod = (a, n) => ((a % n) + n) % n;
function drawTrack() {
  const span = D.sleepers * D.sleeper.pitch;
  for (let i = 0; i < D.sleepers; i++) {
    const x = D.bed.x0 + mod(i * D.sleeper.pitch - S.dist, span);
    const fade = smooth(D.bed.x0 + 0.05, D.bed.x0 + 0.7, x) * smooth(D.bed.x1 - 0.05, D.bed.x1 - 0.7, x);
    const t = translateAlong(P, [x * U, 0, 0]);
    for (const node of sleepers[i]) {
      node.setAttribute("transform", t);
      node.setAttribute("opacity", fade.toFixed(3));
    }
  }
  if (stones) stones.setAttribute("patternTransform", `translate(${(-mod(S.dist, 0.762) * U).toFixed(2)} 0)`);
}
// Steam in the cut-open cylinder: each end tinted by its own pressure from the model.
const ATM = LOCO.atm;
const share = (p) => Math.max(0, Math.min(1, (p - ATM) / (BOILER - ATM)));
const opacity = (p) => (0.05 + 0.5 * share(p)).toFixed(3);
function drawSteam() {
  if (!S.cyc) return;
  const i = Math.floor((mod(S.th, Math.PI * 2) / (Math.PI * 2)) * SAMPLES) % SAMPLES;
  const pf = S.cyc.front[i], pr = S.cyc.rear[i];
  const xp = crossheadX(mod(S.th, Math.PI * 2)) + LOCO.pistonRod;
  const B = D.bore;
  tints.front?.setAttribute("d", lrect(xp + D.pistonT / 2, B.x1, B.z0, B.z1));
  tints.rear?.setAttribute("d", lrect(B.x0, xp - D.pistonT / 2, B.z0, B.z1));
  for (const [id, p] of [["front", pf], ["frontport", pf], ["rear", pr], ["rearport", pr], ["chest", S.cyc.chest]]) tints[id]?.style.setProperty("fill-opacity", opacity(p));
  const o = ports(S.g.xT - valveMid());
  const ex = o.frontEx > 0 ? pf : o.rearEx > 0 ? pr : ATM + LOCO.back;
  tints.ex?.style.setProperty("fill-opacity", opacity(ex));
  tints.valvecav?.style.setProperty("fill-opacity", opacity(ex));
  S.pf = pf;
  S.pr = pr;
}
function draw() {
  apply(poseOf({ th: S.th, thTender: S.thT, g: S.g, gear: S.gear.x, reg: S.reg.x }));
  drawTrack();
  drawSteam();
}

function phaseWords() {
  const kmhNow = Math.abs(S.v) * 3.6;
  const cut = S.cyc ? Math.round(S.cyc.cutoff * 100) : 0;
  const dir = Math.abs(S.gear.x) < 0.08 ? "mid gear" : S.gear.x > 0 ? "forward" : "reverse";
  if (S.reg.x < 0.05 && kmhNow < 0.3) return `standing · ${dir} · regulator shut`;
  if (S.reg.x < 0.05) return `coasting · ${kmhNow.toFixed(0)} km/h`;
  return `${dir} · cutoff ${cut}% · ${kmhNow.toFixed(0)} km/h · ${(S.te * S.reg.x / 1000).toFixed(0)} kN`;
}

// What each end of the near cylinder is doing, from the valve and the piston.
function endWord(inlet, outlet, growing) {
  if (inlet > 0) return "steam in";
  if (outlet > 0) return "exhaust";
  return growing ? "expanding" : "compressing";
}
function valveWords() {
  if (!S.g) return "";
  const s = S.g.xT - valveMid();
  const o = ports(s);
  const th = mod(S.th, Math.PI * 2);
  const dir = S.v < 0 ? -1 : 1;
  const ahead = crossheadX(th + 0.01 * dir) - crossheadX(th);
  const front = endWord(o.frontIn, o.frontEx, ahead < 0);
  const rear = endWord(o.rearIn, o.rearEx, ahead > 0);
  return `front ${front} · rear ${rear} · valve ${s >= 0 ? "+" : "−"}${Math.abs(s * 1000).toFixed(0)} mm`;
}

// ---------- loop
let frame = 0;
let last = 0;
let visible = false;
let lastWords = "";
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
  last = now;
  const calm = still.matches;
  if (touring) {
    tourClock += dt;
    const step = tourAt(tourClock);
    S.gearTarget = step.gear;
    S.regTarget = step.reg;
    S.brake = step.brake;
  }
  settle(S.gear, S.gearTarget, dt, 0.45, calm);
  settle(S.reg, S.regTarget, dt, 0.35, calm);
  const cyc = cycleFor(S.gear.x, S.reg.x);
  // Drawbar pull from the indicated work, against the train's resistance and the brake.
  const dir = S.gear.x >= 0 ? 1 : -1;
  const pull = S.reg.x > 0.02 && cyc.work * dir > 0 ? dir * S.te : 0;
  const resist = 22e3 + 620 * S.v * S.v + S.brake * 45e3;
  if (Math.abs(S.v) < 0.02 && Math.abs(pull) <= resist) S.v = 0;
  else S.v += ((pull - Math.sign(S.v || pull) * resist) / MASS) * dt;
  if (calm) S.v = 0;
  S.th += (S.v / LOCO.wheelR) * dt;
  S.thT += (S.v / D.tenderR) * dt;
  S.dist += S.v * dt;
  S.g = gear(mod(S.th, Math.PI * 2), S.gear.x * LOCO.dieMax, S.g ?? {});
  draw();
  beats(dt);
  stepPuffs(dt);
  drawFire(dt);
  drawSmoke(dt);
  if (tints.boiler) tints.boiler.style.setProperty("fill-opacity", opacity(LOCO.atm + LOCO.boilerBar));
  const words2 = valveWords();
  if (readout2 && words2 !== S.words2) {
    readout2.textContent = words2;
    S.words2 = words2;
  }
  const words = phaseWords();
  if (words !== lastWords) {
    readout.textContent = words;
    lastWords = words;
  }
  const moving = touring || puffs.length > 0 || Math.abs(S.v) > 0 || Math.abs(S.gear.x - S.gearTarget) > 1e-4 || Math.abs(S.reg.x - S.regTarget) > 1e-4 || (S.reg.x > 0.02 && Math.abs(S.gear.x) > 0.05);
  frame = visible && moving ? requestAnimationFrame(tick) : 0;
}
function run() {
  if (!frame && visible) {
    last = 0;
    frame = requestAnimationFrame(tick);
  }
}
new IntersectionObserver((entries) => {
  visible = entries[entries.length - 1].isIntersecting;
  if (visible) run();
}, { rootMargin: "120px 0px" }).observe(stage);

// ---------- input
let dragging = false;
let pressAt = null;
const gearAtPointer = (event) => {
  const box = stage.getBoundingClientRect();
  const u = (event.clientX - box.left) / box.width;
  return Math.max(-1, Math.min(1, (u - 0.5) * 2.6));
};
// A drag moves the reverser; a tap opens or shuts the regulator.
stage.addEventListener("pointerdown", (event) => {
  pressAt = [event.clientX, event.clientY];
  dragging = false;
  stage.setPointerCapture(event.pointerId);
  takeOver();
  run();
});
stage.addEventListener("pointermove", (event) => {
  if (!pressAt) return;
  if (!dragging && Math.hypot(event.clientX - pressAt[0], event.clientY - pressAt[1]) > 6) dragging = true;
  if (dragging) {
    S.gearTarget = gearAtPointer(event);
    run();
  }
});
stage.addEventListener("pointerup", () => {
  if (pressAt && !dragging) {
    S.regTarget = S.regTarget > 0.5 ? 0 : 1;
    status.textContent = S.regTarget > 0.5 ? "regulator open" : "regulator shut";
  }
  pressAt = null;
  dragging = false;
  run();
});
stage.addEventListener("pointercancel", () => {
  pressAt = null;
  dragging = false;
});
stage.addEventListener("keydown", (event) => {
  const step = event.shiftKey ? 0.5 : 0.1;
  if (event.key === "ArrowRight" || event.key === "ArrowLeft" || event.key === "Home" || event.key === "End" || event.key === " " || event.key === "Enter") {
    event.preventDefault();
    takeOver();
    const from = S.gear.x;
    if (event.key === "ArrowRight") S.gearTarget = Math.min(1, from + step);
    if (event.key === "ArrowLeft") S.gearTarget = Math.max(-1, from - step);
    if (event.key === "Home") S.gearTarget = -1;
    if (event.key === "End") S.gearTarget = 1;
    if (event.key === " " || event.key === "Enter") S.regTarget = S.regTarget > 0.5 ? 0 : 1;
    status.textContent = S.regTarget > 0.5 ? "regulator open" : "regulator shut";
    run();
  }
});
S.g = gear(0, D.gear0 * LOCO.dieMax);
cycleFor(S.gear.x, 0);

// ---------- exhaust: one puff per exhaust beat, four beats a turn (two cylinders, both ends)
const LIGHT = document.body.dataset.theme === "light" ? 1 : 0;
const MAXP = 24;
const FRAGMENT = `
uniform vec4 uPuff[${MAXP}];
uniform float uLight;
uniform float uLip;
uniform float uFade;
vec4 inkFor(vec3 seen, float cover){
  vec3 absorbed = 1. - seen;
  float a = max(max(absorbed.r, max(absorbed.g, absorbed.b)), cover);
  return vec4(vec3(a) - absorbed, a);
}
void main(){
  vec2 vb = viewOf(gl_FragCoord.xy);
  vec3 p0 = rayOf(vb);
  vec3 V = towardViewer();
  float dens = 0.;
  float lit = 0.;
  float soot = 0.;
  for (int i = 0; i < ${MAXP}; i++) {
    vec4 q = uPuff[i];
    if (q.w < 1e-4) continue;
    vec3 C = vec3(q.x, 0., q.y);
    vec3 pc = p0 + dot(C - p0, V) * V;
    vec3 d = pc - C;
    float r = q.z;
    float g = exp(-dot(d, d) / (r * r));
    if (g < .003) continue;
    float n = fbm3(pc / (r * .85) + vec3(float(i) * 3.7, float(i) * 1.3, -uTime * .3));
    float shape = smoothstep(.18, .62, g * (.45 + 1.1 * n)) * smoothstep(uLip - 2., uLip + 9., pc.z);
    float w = shape * q.w;
    dens += w;
    lit += w * clamp(.5 + .6 * (pc.z - C.z) / r, 0., 1.);
    soot += w * smoothstep(1.6, .4, r / 20.);
  }
  float a = (1. - exp(-dens * 1.5)) * uFade * smoothstep(3., 28., vb.y) * smoothstep(3., 28., vb.x) * smoothstep(3., 28., uView.x - vb.x);
  if (a < .002) { gl_FragColor = vec4(0.); return; }
  float t = lit / max(dens, 1e-4);
  float s = clamp(soot / max(dens, 1e-4), 0., 1.) * .45;
  vec3 seenL = mix(vec3(.72, .76, .81), vec3(.97, .975, .98), t);
  seenL = mix(vec3(.84, .87, .90), seenL, smoothstep(.0, .6, dens));
  seenL = mix(seenL, vec3(.55, .54, .53), s);
  vec4 light = inkFor(seenL, 0.) * a;
  vec3 seenD = mix(vec3(.30, .32, .34), vec3(.80, .82, .84), t);
  seenD = mix(seenD, vec3(.22, .21, .2), s);
  vec4 dark = vec4(seenD * a, a);
  vec4 col = mix(dark, light, uLight);
  float m = col.a;
  float nz = (hash12(gl_FragCoord.xy + fract(uTime * .61) * 91.) + hash12(gl_FragCoord.yx * 1.37 + fract(uTime * .37) * 57.) - 1.) / 255.;
  col = max(col + nz * smoothstep(0., 1.5 / 255., m), 0.);
  col.rgb = min(col.rgb, vec3(col.a));
  gl_FragColor = col;
}`;
const canvas = stage.querySelector(".sl-gl");
const layer = canvas ? glLayer({ canvas, fragment: FRAGMENT, view: [D.W, D.H], camera: D.camera, uniforms: ["uPuff", "uFade"], fixed: { uLight: LIGHT, uLip: D.lip } }) : null;
if (layer) stage.setAttribute("data-gl", "");
const puffs = [];
const puffData = new Float32Array(MAXP * 4);
let farG = null;
let lastOpen = null;
let blowerAt = 0;
let fireClock = 0;
function emit(strength) {
  if (puffs.length >= MAXP) puffs.shift();
  puffs.push({ x: D.chimney / U, z: D.lip / U, age: 0, strength, w0: 4.2 * strength + 1.2, rise: 0 });
}
function beats(dt) {
  // Exhaust edges open in either cylinder: near side at th, far (right-hand) side leading by 90 degrees.
  const rho = S.gear.x * LOCO.dieMax;
  farG = gear(mod(S.th + Math.PI / 2, Math.PI * 2), rho, farG ?? {});
  const near = ports(S.g.xT - valveMid());
  const far = ports(farG.xT - valveMid());
  const open = [near.frontEx > 0, near.rearEx > 0, far.frontEx > 0, far.rearEx > 0];
  if (lastOpen && Math.abs(S.v) > 0.05) {
    const i = Math.floor((mod(S.th, Math.PI * 2) / (Math.PI * 2)) * SAMPLES) % SAMPLES;
    open.forEach((on, k) => {
      if (on && !lastOpen[k]) {
        const p = k === 0 ? S.cyc.front[i] : k === 1 ? S.cyc.rear[i] : (S.cyc.front[(i + SAMPLES / 4) % SAMPLES] + S.cyc.rear[(i + SAMPLES / 4) % SAMPLES]) / 2;
        const strength = Math.max(0.12, Math.min(1, (p - 1.4) / 7)) * (S.reg.x > 0.05 ? 1 : 0.25);
        emit(strength);
        S.draughtAt = fireClock;
        S.draughtStrength = strength;
      }
    });
  }
  lastOpen = open;
  // Standing, the blower keeps a thin draught and a lazy wisp at the chimney.
  S.still = Math.abs(S.v) < 0.05 ? (S.still ?? 0) + dt : 0;
  if (Math.abs(S.v) < 0.05 && (touring || S.still < 3)) {
    blowerAt += dt;
    if (blowerAt > 0.45) {
      blowerAt = 0;
      emit(0.1);
    }
  }
}
function stepPuffs(dt) {
  for (const p of puffs) {
    p.age += dt;
    // Thrown up by the blast, slowed by the air, then drifting up; the air stays put while the engine moves.
    p.w0 *= Math.exp(-dt / 0.35);
    p.z += (p.w0 + 0.16) * dt;
    p.x -= S.v * dt;
  }
  while (puffs.length && (puffs[0].age > 3.6 || puffs[0].x < -12 || puffs[0].x > 7.5)) puffs.shift();
  puffData.fill(0);
  puffs.forEach((p, i) => {
    const r = (0.2 + 0.5 * Math.sqrt(p.age) * (0.6 + 0.6 * p.strength)) * U;
    const life = smooth(0, 0.08, p.age) * Math.exp(-p.age / 1.4) * smooth(3.6, 2.6, p.age) * smooth(-12, -9.5, p.x) * smooth(7.5, 6.2, p.x) * smooth(5.7, 5.0, p.z);
    puffData[i * 4] = p.x * U;
    puffData[i * 4 + 1] = Math.min(p.z, 6.0) * U;
    puffData[i * 4 + 2] = r;
    puffData[i * 4 + 3] = p.strength * life * (0.22 * U * U) / (r * r) * 1.6;
  });
}
// The fire answers each beat: the blast draws air up through the grate.
const flames = [...svg.querySelectorAll("[data-flame]")];
const glow = svg.querySelector("[data-glow]");
const bedEl = svg.querySelector("[data-bed]");
function drawFire(dt) {
  fireClock += dt;
  const draught = S.draughtAt !== undefined ? burst(fireClock - S.draughtAt, 0.05, 0.25) * (S.draughtStrength ?? 0) : 0;
  const level = 0.45 + 0.3 * S.reg.x + 0.45 * draught;
  flames.forEach((el, i) => {
    const flick = 0.82 + 0.18 * Math.sin(fireClock * (5.3 + i * 1.7) + i * 2.1) * Math.sin(fireClock * (2.1 + i * 0.9));
    el.setAttribute("opacity", Math.min(1, level * flick).toFixed(3));
  });
  glow?.setAttribute("opacity", (0.06 + 0.12 * level).toFixed(3));
  bedEl?.setAttribute("opacity", (0.7 + 0.3 * Math.min(1, level)).toFixed(3));
}
let glClock = 0;
function drawSmoke(dt) {
  glClock += dt;
  if (!layer) return;
  if (!puffs.length) {
    layer.clear();
    return;
  }
  layer.draw({ uPuff: puffData, uFade: 1 }, still.matches ? 0.8 : glClock);
}
