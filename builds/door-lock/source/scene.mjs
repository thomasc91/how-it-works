// Puts the parts together for any moment: which key is where, how far in it is, and how far the plug has turned.
import { HOME, PARK, FLOOR } from "./frame.mjs";
const ease = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// a key on its way between the lock (w = 0) and its slot in the rack (w = 1). The wrong key hops over the right one
export function keyPose(M, name, out, w, deg = 0) {
  if (w <= 0) return { dx: out, dy: 0, dz: 0, deg };
  const hop = name === "wrong", y = HOME[name] * (hop ? ease(0.2, 0.74, w) : ease(0, 0.62, w)), dx = M.OUT + (PARK.dx - M.OUT) * ease(0.34, 0.9, w);
  const dz = hop ? 13.6 * ease(0, 0.34, w) + (PARK.dz - 13.6) * ease(0.72, 1, w) : PARK.dz * ease(0.6, 1, w);
  return { dx, dy: y, dz, deg: 0 };
}
// state: { name: the key at the lock or null, out, deg, way: { right, wrong } } where way is 0 at the lock and 1 in the rack
export function makeScene(T, F, M) {
  const { R, PINS, PROFILE, BLADE } = M, OPEN = [R.cut, R.face], END = R.face + R.nose;
  const still = {
    base: F.base() + F.stand(), casing: F.boltCase(), tail: F.tail(), rear: T.named("shell", T.rearBlock() + T.boreWall(...OPEN) + T.lowerStrip(...OPEN)),
    upper: T.named("shell", T.upperShell(...OPEN, PINS)), jamb: F.jamb(), rackFloor: F.rack.floor(), cheeks: F.rack.cheeks,
  };
  const stacksOf = (s) => M.stacks(s.name && s.way[s.name] <= 0 ? s.name : null, s.out);
  function moving(s) {
    const list = stacksOf(s), atLock = s.name && s.way[s.name] <= 0, pose = atLock ? { dx: s.out, deg: s.deg } : null, early = s.deg < 3, prof = atLock ? PROFILE[s.name] : null, b = F.boltGroup(s.deg);
    const order = list.map((x, i) => [x, i]).sort((p, q) => p[0].x - q[0].x);
    const plug = T.named("plug", T.halfPlug(...OPEN, R.plug, s.deg, { covered: true }) + T.plugHoles(PINS, s.deg)) + (early ? (atLock ? T.bladeIn(s.name, prof, pose, BLADE.tip, R.face - s.out) : "") : T.bladeAndPins(atLock ? s.name : null, prof, list, pose, s.deg));
    const pins = order.map(([x, i]) => (early ? T.keyPinSvg(x, i, s.deg) : "") + T.driverSvg(x, i, s.deg)).join("");
    const nose = T.named("plug", T.halfPlug(R.face, END, R.flange, s.deg)) + (atLock ? T.bladeIn(s.name, prof, pose, R.face - s.out, END - s.out) + T.keyPiece(s.name, prof, pose, END - s.out, 99, -BLADE.half, BLADE.half) + T.groove(s.name, pose) : "");
    const bays = [[], [], []];
    for (const n of ["right", "wrong"]) if (s.way[n] > 0) { const p = keyPose(M, n, s.out, s.way[n]); bays[p.dy < 12.35 ? 0 : p.dy < 17.4 ? 1 : 2].push([p.dy, T.keyPiece(n, PROFILE[n], p, BLADE.tip, 99, -BLADE.half, BLADE.half, { groove: true })]); }
    const bay = bays.map((l) => l.sort((p, q) => p[0] - q[0]).map(([, svg]) => svg).join(""));
    return { bolt: b.first, plates: b.middle, strike: b.last, plug, pins, nose, air: bay[0], bayA: bay[1], bayB: bay[2] };
  }
  const slot = (n, svg) => `<g data-slot="${n}">${svg}</g>`;
  function whole(s) {
    const m = moving(s);
    return [still.base, still.casing, slot("bolt", m.bolt), still.tail, slot("plates", m.plates), still.jamb, slot("strike", m.strike), still.rear, slot("plug", m.plug), `<g data-upper>${still.upper}</g>`, slot("pins", m.pins), slot("nose", m.nose), slot("air", m.air), still.rackFloor, still.cheeks[0], slot("bayA", m.bayA), still.cheeks[1], slot("bayB", m.bayB), still.cheeks[2]].join("");
  }
  return { still, moving, whole, stacksOf };
}

// ---- Fig 2: the same slice of lock three times, each with a different cut in the key
export const SLICE = { foot: { x: -5.9, y: -9, w: 11.8, d: 16, r: 1.4 }, x0: -3, x1: 3, codes: [6, 3, 0], names: ["TOO DEEP", "JUST RIGHT", "TOO SHALLOW"], pitch: 20 };
export const sliceProfile = (M, code) => { const h = M.cutHeight(code), up = M.BLADE.full - h; return [[M.BLADE.tip, M.BLADE.full], [-0.5 - up, M.BLADE.full], [-0.5, h], [0.5, h], [0.5 + up, M.BLADE.full], [M.BLADE.shoulder, M.BLADE.full]]; };
export function makeSlice(T, F, M, code, label, k) {
  const { R } = M, { x0, x1 } = SLICE, prof = sliceProfile(M, code), metal = Math.abs(code - SLICE.codes[1]) ? "low" : "right", length = R.plug - M.BLADE.lo - M.cutHeight(SLICE.codes[1]), tip = M.BLADE.lo + M.cutHeight(code), split = tip + length;
  const stack = { x: 0, tip, split, off: split - R.plug, driverTop: split + R.driver }, limit = Math.abs(stack.off) < 0.06 ? M.TURN : M.PLAY;
  const foot = SLICE.foot, z = -17.5;
  const web = [...T.arc(0, 0, R.shell, 270, 215, 12), [-7.6, z + 3], [0, z + 3]];
  const still = T.named("foot", [`<path class="iso-halo" d="${k.haloOf(foot, z, 3, T.P)}"/>`, T.S(k.slabOf(foot, z, 3, T.P, 6, 0.3), { tone: "mid", inner: T.L(k.sideSeam(foot, z + 0.8, T.P, 6), { tone: "faint" }) }),
    `<g class="lk-label">${k.faceTextSvg(k.topMatrix([0, 3.6], z + 3, T.P), label, { size: 1.5, tone: "hi", anchor: "middle" })}</g>`,
    k.corners(foot, 1.7).filter(([, y]) => y < 0).map(([x, y]) => T.screw(F.flat(z + 3), x, y, 0.75, 20)).join(""), T.solid(T.plate(web, T.basis([0, 0, 0], T.Y, T.Z, T.X), x0, x1, { tone: "mid", crease: "lo", on: "" })), T.screw(T.CUT, 0, -11.6, 0.8, 60)].join("")) + T.named("shell", T.boreWall(x0, x1, true) + T.lowerStrip(x0, x1, true)), upper = T.named("shell", T.upperShell(x0, x1, [0], true));
  function moving(deg) {
    const pose = { dx: 0, deg }, early = deg < 3, opts = { from: x0, to: x1, cap: true, slot: [x0, x1], length };
    return { plug: T.named("plug", T.halfPlug(x0, x1, R.plug, deg, { loose: true }) + T.plugHoles([0], deg)) + (early ? T.bladeIn(metal, prof, pose, x0, x1, opts) : T.bladeAndPins(metal, prof, [stack], pose, deg, opts)), pins: (early ? T.keyPinSvg(stack, 0, deg, length) : "") + T.driverSvg(stack, 0, deg) };
  }
  const whole = (deg) => { const m = moving(deg); return `${still}<g data-slot="plug">${m.plug}</g>${upper}<g data-slot="pins">${m.pins}</g>`; };
  return { still, moving, whole, stack, limit, prof, length };
}
