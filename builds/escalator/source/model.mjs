// A short escalator, 600 mm wide. Millimetres, seconds, kilograms. x runs up the escalator, z is up from the lower landing.
export const M = {
  incline: 30,                          // degrees
  tread: 400, pitch: 405, links: 3,     // step depth, step spacing along the chain, chain links per step
  width: 600, teeth: 17,                // step width; teeth on the sprockets that carry the step chain
  bend: 1000,                           // radius of the curves between level and sloping track
  steps: 31, low: 960, high: 1090,      // steps in the loop; level chain track at the bottom and the top
  chainWheel: [300, -55], trailWheel: [90, -255],   // both wheels of a step, measured from the front edge of its tread
  chainR: 40, trailR: 35, turn: 30,    // wheel radii; how far past the sprocket centre the trailer track turns back
  speed: 0.5, accel: 0.45,              // m/s, m/s^2
  rider: 75, step: 22, rolling: 0.045, rails: 160, gear: 0.82, g: 9.81,   // kg, kg of step and chain per step, drag, N on both handrails, efficiency
  motor: 1440, driveTeeth: [11, 26],    // rpm of a 4-pole motor on 50 Hz mains; teeth on the drive chain's two sprockets
};
const TAU = Math.PI * 2, TILT = (M.incline * Math.PI) / 180;
export const LINK = M.pitch / M.links;                                    // one chain link
export const R = (M.teeth * LINK) / TAU;                                  // sprocket radius
export const LOOP = M.steps * M.pitch;                                    // the whole loop of chain
export const RUN = LOOP / 2 - Math.PI * R;                                // the upper half of it, from sprocket to sprocket
const ARC = M.bend * TILT, SLOPE = RUN - M.low - M.high - 2 * ARC;         // length of one curve, and of the straight slope
export const RISE = 2 * M.bend * (1 - Math.cos(TILT)) + SLOPE * Math.sin(TILT);
export const SPAN = M.low + M.high + 2 * M.bend * Math.sin(TILT) + SLOPE * Math.cos(TILT);   // from one sprocket to the other
export const Z0 = M.chainWheel[1];
export const ENDS = { low: [0, Z0 - R], high: [SPAN, Z0 + RISE - R] };     // sprocket centres
export const A = M.chainWheel[0] - M.trailWheel[0];                       // how far the trailing wheel is behind the chain wheel
export const B = M.chainWheel[1] - M.trailWheel[1];                       // and how far below it
export const BAR = Math.hypot(A, B);                                       // the fixed distance between a step's two wheels
export const SMALL = R - B;                                                // radius of the trailer track where it turns back

// the upper run of the chain track: distance along it -> point and slope angle
export function upper(s) {
  const cx = M.low, sn = Math.sin(TILT), cs = Math.cos(TILT);
  if (s <= M.low) return { x: s, z: Z0, a: 0 };
  let t = s - M.low;
  if (t <= ARC) { const a = t / M.bend; return { x: cx + M.bend * Math.sin(a), z: Z0 + M.bend * (1 - Math.cos(a)), a }; }
  t -= ARC;
  const x1 = cx + M.bend * sn, z1 = Z0 + M.bend * (1 - cs);
  if (t <= SLOPE) return { x: x1 + t * cs, z: z1 + t * sn, a: TILT };
  t -= SLOPE;
  const x2 = x1 + SLOPE * cs, z2 = z1 + SLOPE * sn;
  if (t <= ARC) { const a = TILT - t / M.bend; return { x: x2 + M.bend * (sn - Math.sin(a)), z: z2 + M.bend * (Math.cos(a) - cs), a }; }
  return { x: SPAN - (RUN - s), z: Z0 + RISE, a: 0 };
}
export const wrap = (s) => ((s % LOOP) + LOOP) % LOOP;
// the whole chain track: up, round the top sprocket, back underneath, round the bottom one
export function chain(s) {
  s = wrap(s);
  if (s <= RUN) return upper(s);
  s -= RUN;
  const half = Math.PI * R;
  if (s < half) { const g = Math.PI / 2 - s / R; return { x: SPAN + R * Math.cos(g), z: ENDS.high[1] + R * Math.sin(g), a: g - Math.PI / 2 }; }
  s -= half;
  if (s <= RUN) { const p = upper(RUN - s); return { x: p.x, z: p.z - 2 * R, a: p.a - Math.PI }; }
  s -= RUN;
  const g = -Math.PI / 2 - s / R; return { x: R * Math.cos(g), z: ENDS.low[1] + R * Math.sin(g), a: g - Math.PI / 2 };
}
// The trailer track at a turn: level, half a circle, level again, seen from the sprocket centre. u is the distance along it, 0 where the half circle starts.
export function trailTurn(u) {
  if (u <= 0) return [M.turn + u, SMALL];
  const h = Math.PI * SMALL;
  if (u < h) { const g = Math.PI / 2 - u / SMALL; return [M.turn + SMALL * Math.cos(g), SMALL * Math.sin(g)]; }
  return [M.turn - (u - h), -SMALL];
}
// How far a step has turned over when its chain wheel is q past the top of the sprocket: the trailer wheel is the point of its own track
// that lies exactly one bar length behind the chain wheel.
const turnEnd = Math.PI * R + A - M.turn;                                  // after this both wheels are on level track again
const behind = (q) => (q < Math.PI * R ? [R * Math.sin(q / R), R * Math.cos(q / R)] : [-(q - Math.PI * R), -R]);
const FINE = 2, TABLE = [];
{
  let u = -A - M.turn;
  for (let q = 0; q <= turnEnd + FINE; q += FINE) {
    const [cx, cz] = behind(q), far = (v) => { const [x, z] = trailTurn(v); return Math.hypot(cx - x, cz - z) - BAR; };
    let lo = u - 0.01, hi = lo; while (far(hi) > 0 && hi < lo + 60) hi += 0.5;                           // the first place on the track that is close enough
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (far(m) > 0) lo = m; else hi = m; }
    u = (lo + hi) / 2;
    const [x, z] = trailTurn(u); let a = Math.atan2(cz - z, cx - x) - Math.atan2(B, A); while (a > 0.01) a -= TAU;
    TABLE.push(a);
  }
}
const turned = (q) => { if (q <= 0) return 0; if (q >= turnEnd) return -Math.PI; const i = Math.floor(q / FINE), f = q / FINE - i; return TABLE[i] + (TABLE[i + 1] - TABLE[i]) * f; };
// A step whose chain wheel is s along the loop: where that wheel is, and how far the step has turned (0 level, -pi upside down).
export function step(s) {
  s = wrap(s);
  const c = chain(s), half = RUN + Math.PI * R;
  const tilt = s < half - Math.PI * R ? (s < turnEnd - Math.PI * R ? turned(s + Math.PI * R) - Math.PI : 0) : s < half + RUN ? turned(s - RUN) : turned(s - half - RUN) - Math.PI;
  return { x: c.x, z: c.z, tilt: tilt < -TAU + 1e-4 ? 0 : tilt };
}
// a point given in the step's own frame (from the front edge of its tread) -> machine
export function place(p, [x, z]) {
  const cs = Math.cos(p.tilt), sn = Math.sin(p.tilt), dx = x - M.chainWheel[0], dz = z - M.chainWheel[1];
  return [p.x + dx * cs - dz * sn, p.z + dx * sn + dz * cs];
}
export const trail = (p) => place(p, M.trailWheel);
// how much higher each step is than the one before it, and how far apart the two tracks are, for a step at s on the upper run
export const lift = (s) => upper(s).z - upper(Math.max(0, s - M.pitch)).z;
export const gap = (s) => { const a = upper(s).a; return B * Math.cos(a) - A * Math.sin(a); };

// ---- the side of a step, from the front edge of its tread. The front is an arc about the tread's own back edge, so the step below
// can slide up and down it with the same small gap all the way.
const FRONT = 215;
export const side = () => {
  const T = M.tread, n = 7, end = Math.asin(FRONT / T), out = [];
  for (let i = 0; i <= n; i++) { const g = (end * i) / n; out.push([T - T * Math.cos(g), -T * Math.sin(g)]); }
  return [...out, [74, -262], [106, -270], [T, -92], [T, 0]];
};

// ---- riders and the motor
export const COMB = { low: 335, high: SPAN - 350 };                        // where the steps slide out from under one floor plate and in under the other
export const FLOOR = 54;                                                  // the floor plates sit this far above the treads
export const rpm = (v) => (v * 1000) / R / TAU * 60;                       // of the main sprocket
export const GEARBOX = M.motor / (rpm(M.speed) * (M.driveTeeth[1] / M.driveTeeth[0]));
// watts the motor must supply at v m/s (up is positive), with `climb` = each rider's slope (0 level, 0.5 on the incline) added up
export function power(v, riders, climb) {
  const drag = ((M.steps * M.step + riders * M.rider) * M.g * M.rolling + M.rails) * Math.abs(v), work = climb * M.rider * M.g * v, need = drag + work;
  return need >= 0 ? need / M.gear : need * M.gear;                        // below zero the riders drive the motor, which then holds them back
}
export const perHour = (v, share) => ((Math.abs(v) * 1000) / M.pitch) * 3600 * share;
// the distance along the upper track at which it passes over x
export function sAt(x) { let lo = 0, hi = RUN; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (upper(m).x < x) lo = m; else hi = m; } return (lo + hi) / 2; }

// ---- the riders. One may stand on every step; `s` is how far that step's chain wheel is past the bottom sprocket, and keeps counting past both ends.
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const STAND = 180;
export const WALK = { from: -470, to: SPAN + 470, fade: 230 };   // where on the tread they stand; where they come into view and leave it
const ORDER = [0, 4, 2, 6, 1, 5, 3, 7];                                    // which steps of every eight fill up first
export const taken = (i, level) => ORDER[((i % 8) + 8) % 8] < level;
export function rider(s, stir = 1) {
  const p = s < 0 ? { x: s, z: Z0, a: 0 } : s > RUN ? { x: SPAN + s - RUN, z: Z0 + RISE, a: 0 } : upper(s), x = p.x - M.chainWheel[0] + STAND;
  const on = COMB.low - 20, done = COMB.low + 200, lift = COMB.high - 300, land = COMB.high - 40, onto = smooth(on, done, x), off = smooth(lift, land, x), hop = (t) => 90 * Math.sin(Math.PI * t) ** 2;
  const walk = x < on ? on - x : x > land ? x - land : 0;
  const z = p.z - Z0 + FLOOR * (1 - onto + off) + stir * (hop(onto) + hop(off) + 26 * Math.abs(Math.sin((Math.PI * walk) / 250)));
  return { x, z, shown: smooth(WALK.from, WALK.from + WALK.fade, x) * (1 - smooth(WALK.to - WALK.fade, WALK.to, x)), aboard: x > COMB.low && x < COMB.high, climb: x > COMB.low && x < COMB.high ? Math.sin(p.a) : 0 };
}
