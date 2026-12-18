// Both bows in a tilting frame: x along the arrow, z up the bow, y towards the viewer, origin at the grip.
import { Mesh, MAT, TONE } from "./mesh.mjs";
export { Mesh };
const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const norm = (x, z) => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; };

// Sweep a rounded bar along points in the x-z plane. Each row: { p:[x,z], w half width in y, t half thickness }.
function sweep(m, rows, mat, { y = 0, k = 10, square = 0.75, caps = true } = {}) {
  const pow = (v) => Math.sign(v) * Math.abs(v) ** square;
  const ring = rows.map((r, i) => {
    const a = rows[Math.max(0, i - 1)].p, b = rows[Math.min(rows.length - 1, i + 1)].p, [tx, tz] = norm(b[0] - a[0], b[1] - a[1]), n = [-tz, tx];
    return Array.from({ length: k + 1 }, (_, j) => {
      const q = (j / k) * TAU, c = pow(Math.cos(q)), s = pow(Math.sin(q));
      const nx = Math.cos(q) / r.t, ny = Math.sin(q) / r.w, l = Math.hypot(nx, ny);
      return { p: [r.p[0] + n[0] * c * r.t, (r.y ?? y) + s * r.w, r.p[1] + n[1] * c * r.t], n: [(n[0] * nx) / l, ny / l, (n[1] * nx) / l] };
    });
  });
  for (let i = 0; i + 1 < ring.length; i++) for (let j = 0; j < k; j++)
    for (const [a, b] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]) m.vertex(ring[a][b].p, ring[a][b].n, mat, 1);
  if (caps) for (const [end, s] of [[0, -1], [ring.length - 1, 1]]) {
    const a = rows[Math.max(0, end - 1)].p, b = rows[Math.min(rows.length - 1, end + 1)].p, [tx, tz] = norm(b[0] - a[0], b[1] - a[1]), c = [rows[end].p[0], rows[end].y ?? y, rows[end].p[1]];
    for (let j = 0; j < k; j++) { m.vertex(c, [tx * s, 0, tz * s], mat); m.vertex(ring[end][j].p, [tx * s, 0, tz * s], mat); m.vertex(ring[end][j + 1].p, [tx * s, 0, tz * s], mat); }
  }
  return ring;
}
// A flat plate with a convex outline in the x-z plane, between two y values.
function plate(m, pts, y0, y1, mat, tone = TONE.hi, width = 1.1) {
  const c = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]);
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length]; let n = norm(b[1] - a[1], a[0] - b[0]);
    if (n[0] * (a[0] - c[0]) + n[1] * (a[1] - c[1]) < 0) n = [-n[0], -n[1]];
    for (const q of [[a, y0], [b, y0], [b, y1], [a, y0], [b, y1], [a, y1]]) m.vertex([q[0][0], q[1], q[0][1]], [n[0], 0, n[1]], mat);
    for (const [y, s] of [[y0, -1], [y1, 1]]) for (const q of [c, a, b]) m.vertex([q[0], y, q[1]], [0, s, 0], mat);
  });
  m.poly(pts.map((p) => [p[0], y1 + 0.0005, p[1]]), tone, width, true); m.poly(pts.map((p) => [p[0], y0, p[1]]), tone, width, true);
}
const circle = (c, r, n = 24, a0 = 0) => Array.from({ length: n }, (_, i) => [c[0] + Math.cos(a0 + (i / n) * TAU) * r, c[1] + Math.sin(a0 + (i / n) * TAU) * r]);
const at = (p, y) => [p[0], y, p[1]];

// ---- Arrow, drawn a little thicker than life so it reads ----------------
export function arrowInto(m, nock, kind, dx = 0) {
  const wood = kind === "wood", L = wood ? 0.82 : 0.76, r = wood ? 0.0068 : 0.0046, x0 = -nock + dx, x1 = x0 + L;
  m.tube([x0, 0, 0], [x1, 0, 0], r, r, wood ? MAT.spar : MAT.dark, 8);
  m.tube([x1 - 0.01, 0, 0], [x1 + (wood ? 0.1 : 0.05), 0, 0], wood ? 0.012 : 0.0065, 0.0008, MAT.foil, 8);
  if (wood) m.tube([x1 - 0.05, 0, 0], [x1, 0, 0], 0.0095, 0.011, MAT.foil, 8);
  const f0 = x0 + 0.03, f1 = f0 + (wood ? 0.19 : 0.058), h = wood ? 0.026 : 0.017;
  for (const a of [0.5, 0.5 + TAU / 3, 0.5 + (2 * TAU) / 3]) {
    const c = Math.cos(a), s = Math.sin(a), q = (x, k) => [x, s * (r + h * k), c * (r + h * k)], ring = [q(f0, 0), q(f0 + 0.008, 1), q(mix(f0, f1, 0.45), 0.86), q(f1, 0)];
    m.flat(ring[0], ring[1], ring[2], MAT.kite); m.flat(ring[0], ring[2], ring[3], MAT.kite); m.poly(ring, TONE.mid, 0.9, true);
  }
  m.tube([x0 - 0.006, 0, 0], [x0 + 0.018, 0, 0], r * 1.35, r * 1.2, MAT.foil, 7);
}

// ---- The test stand: a post, a tilting rail with a scale, a pulley ------
export const PIVOT = 2.15, REAR = 1.02;
export function standMesh() { // fixed, origin on the floor under the grip
  const m = new Mesh(), y = -0.3, O = [0, y];
  const disc = (r, z0, z1, mat) => { const n = 36, ring = circle([0, y], r, n); ring.forEach((a, i) => { const b = ring[(i + 1) % n], u = norm(a[0], a[1] - y), v = norm(b[0], b[1] - y);
    for (const [p, q, z] of [[a, u, z0], [b, v, z0], [b, v, z1], [a, u, z0], [b, v, z1], [a, u, z1]]) m.vertex([p[0], p[1], z], [q[0], q[1], 0], mat);
    for (const p of [[0, y], a, b]) m.vertex([p[0], p[1], z1], [0, 0, 1], mat); });
    m.poly(ring.map((p) => [p[0], p[1], z1]), TONE.hi, 1.1, true); m.poly(ring.map((p) => [p[0], p[1], z0]), TONE.mid, 1, true); };
  disc(0.34, 0.001, 0.035, MAT.paper); disc(0.12, 0.035, 0.07, MAT.paper);
  m.ring([0, y, 0.0362], 0.31, "z", TONE.faint, 0.8, 36);
  for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + 0.3; m.ring([Math.cos(a) * 0.265, y + Math.sin(a) * 0.265, 0.036], 0.014, "z", TONE.mid, 0.9, 10); }
  m.tube([O[0], y, 0.07], [O[0], y, 1.32], 0.05, 0.05, MAT.paper, 18); m.tube([0, y, 1.28], [0, y, 1.36], 0.066, 0.066, MAT.spar, 18);
  m.tube([O[0], y, 1.32], [O[0], y, PIVOT], 0.036, 0.036, MAT.paper, 16);
  m.ring([0, y, 1.28], 0.066, "z", TONE.hi, 1, 18); m.ring([0, y, 1.36], 0.066, "z", TONE.mid, 0.9, 18); m.ring([0, y, 0.5], 0.05, "z", TONE.faint, 0.8, 18); m.ring([0, y, 0.9], 0.05, "z", TONE.faint, 0.8, 18);
  m.tube([0.05, y, 1.32], [0.15, y, 1.32], 0.01, 0.01, MAT.spar, 8); m.ball([0.165, y, 1.32], [0.026, 0.026, 0.026], MAT.foil, { steps: 7 });
  for (const a of [0.52, 2.62, 4.71]) { const c = Math.cos(a), s = Math.sin(a); m.tube([c * 0.22, y + s * 0.22, 0.035], [c * 0.05, y + s * 0.05, 0.42], 0.013, 0.013, MAT.spar, 8); }
  // Angle quadrant on the head.
  const q = [[0, PIVOT]]; for (let i = 0; i <= 18; i++) { const a = Math.PI - 0.12 + (i / 18) * (Math.PI * 0.25 + 0.24); q.push([Math.cos(a) * 0.3, PIVOT + Math.sin(a) * 0.3]); }
  plate(m, q, y + 0.045, y + 0.06, MAT.paper, TONE.hi, 1.1);
  for (let d = 0; d <= 45; d += 5) { const a = Math.PI + (d * Math.PI) / 180, r0 = d % 15 ? 0.272 : 0.255; m.seg([Math.cos(a) * r0, y + 0.0615, PIVOT + Math.sin(a) * r0], [Math.cos(a) * 0.292, y + 0.0615, PIVOT + Math.sin(a) * 0.292], d % 15 ? TONE.mid : TONE.hi, 1); }
  // Landing pad for the weights.
  return m;
}
export function railMesh() { // tilts with the bow
  const m = new Mesh(), y = -0.17;
  m.tube([0, -0.3, 0], [0, -0.1, 0], 0.03, 0.03, MAT.spar, 14); m.ring([0, -0.1, 0], 0.03, "y", TONE.mid, 1, 16);
  m.box(-REAR, y - 0.018, -0.022, 0.07, y + 0.018, 0.022, MAT.paper, TONE.hi, 1.1);
  for (let i = 0; i <= 18; i++) { const x = -0.06 - i * 0.05; m.seg([x, y + 0.0185, 0.021], [x, y + 0.0185, i % 2 ? 0.009 : -0.002], i % 2 ? TONE.lo : TONE.mid, 0.9); }
  for (const x of [-REAR + 0.03, 0.045]) m.ball([x, y + 0.019, 0], [0.007, 0.004, 0.007], MAT.foil, { steps: 5 });
  // Grip clamp arm.
  m.box(-0.022, y, -0.02, 0.034, -0.022, 0.02, MAT.spar, TONE.mid, 1);
  // Rear pulley in a fork.
  const c = [-REAR - 0.0, 0.055];
  m.box(-REAR - 0.025, y, -0.03, -REAR + 0.025, 0.02, -0.012, MAT.spar, TONE.mid, 1);
  plate(m, circle([-REAR, -0.055], 0.055, 26), -0.011, 0.011, MAT.paper, TONE.hi, 1.2);
  m.ring([-REAR, 0.0125, -0.055], 0.04, "y", TONE.mid, 0.9, 22); m.ball([-REAR, 0.013, -0.055], [0.013, 0.008, 0.013], MAT.foil, { steps: 6 });
  return m;
}
// The carriage that holds the string, for one draw position.
function carriage(m, d, closed) {
  const y = -0.17, x = -d;
  m.box(x - 0.085, y - 0.03, -0.034, x - 0.02, y + 0.03, 0.034, MAT.spar, TONE.hi, 1.1);
  m.box(x - 0.07, y + 0.03, -0.012, x - 0.035, 0.012, 0.012, MAT.spar, TONE.mid, 1);
  m.tube([x - 0.05, 0, 0], [x - 0.014, 0, 0], 0.011, 0.009, MAT.foil, 9);
  const o = closed ? 0 : 0.5;
  for (const s of [-1, 1]) m.tube([x - 0.018, 0, s * 0.006], [x + 0.004, 0, s * (0.006 + 0.02 * o)], 0.0045, 0.0035, MAT.foil, 6);
}

// ---- English longbow: one long D-shaped stave of yew --------------------
const HALF = 0.965;
const arc = (k) => (k < 1e-5 ? [0, HALF] : [(1 - Math.cos(k * HALF)) / k, Math.sin(k * HALF) / k]);
const solve = (f, lo, hi) => { for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (f(m) < 0) lo = m; else hi = m; } return (lo + hi) / 2; };
const K0 = solve((k) => arc(k)[0] - 0.16, 0.01, 2), STRING = arc(K0)[1];
export const bend = (d) => (d <= 0.1605 ? K0 : solve((k) => STRING - Math.hypot(arc(k)[1], d - arc(k)[0]), K0, 1.9));
export function longbowStatic() {
  const m = new Mesh();
  sweep(m, [-0.06, -0.03, 0, 0.03, 0.06].map((z) => ({ p: [0.004, z], w: 0.021, t: 0.021 })), MAT.crew, { k: 14, square: 1 }); // leather grip
  for (let i = 0; i < 6; i++) { const z = -0.05 + i * 0.02; m.poly(Array.from({ length: 9 }, (_, j) => { const a = -0.3 + (j / 8) * 2.6; return [0.004 - Math.cos(a) * 0.0216, Math.sin(a) * 0.0216, z + j * 0.0012]; }), TONE.faint, 0.8); }
  return m;
}
export function longbowMoving(m, d, { closed, wobble = 0, held }) {
  const k = bend(d) * (1 + wobble), n = 22;
  for (const side of [-1, 1]) {
    const rows = Array.from({ length: n + 1 }, (_, i) => { const s = (i / n) * HALF, a = k * s, x = k < 1e-5 ? 0 : -(1 - Math.cos(a)) / k, z = Math.sin(a) / k, g = 1 - 0.62 * (i / n) ** 1.5; return { p: [x, side * z], w: 0.0175 * g, t: 0.0165 * g }; });
    sweep(m, rows, MAT.paper, { k: 12, square: 0.95 });
    m.poly(rows.slice(1).map((r, i) => { const q = rows[i], [tx, tz] = norm(r.p[0] - q.p[0], r.p[1] - q.p[1]), o = side * 0.35 * r.t; return [r.p[0] + tz * o, r.w * 0.99, r.p[1] - tx * o]; }), TONE.lo, 0.9); // sapwood line
    const tip = rows[n].p, q = rows[n - 2].p, [tx, tz] = norm(tip[0] - q[0], tip[1] - q[1]);
    sweep(m, [{ p: [tip[0] - tx * 0.035, tip[1] - tz * 0.035], w: 0.0095, t: 0.0095 }, { p: tip, w: 0.0088, t: 0.0088 }, { p: [tip[0] + tx * 0.03 + tz * side * 0.004, tip[1] + tz * 0.03], w: 0.003, t: 0.003 }], MAT.foil, { k: 8, square: 1 }); // horn nock
    m.seg([tip[0] - 0.004, 0, tip[1]], [-d, 0, 0], TONE.hi, 1.3);
  }
  carriage(m, held ?? d, closed);
}

// ---- Compound bow: stiff riser, short limbs, a cam at each end ----------
const AX0 = [-0.112, 0.43], AX1 = [-0.165, 0.365];
// Cam outline about its axle: a fat lobe that swings round as the string peels off.
const CAM = Array.from({ length: 40 }, (_, i) => { const a = (i / 40) * TAU, r = 0.054 * (1 + 0.36 * Math.cos(a - 0.5) + 0.06 * Math.cos(2 * a)); return [Math.cos(a) * r, Math.sin(a) * r]; });
const spinAt = (d) => { const s = Math.min(1, Math.max(0, (d - 0.178) / 0.542)); return -0.95 + 3.75 * s; };
export function compoundStatic() {
  const m = new Mesh();
  for (const s of [-1, 1]) {
    const path = [[0.004, 0.045, 0.019, 0.018], [0.03, 0.085, 0.018, 0.018], [0.072, 0.135, 0.017, 0.021], [0.1, 0.19, 0.017, 0.026], [0.106, 0.245, 0.018, 0.027], [0.098, 0.3, 0.021, 0.024], [0.088, 0.338, 0.024, 0.02]];
    sweep(m, path.map(([x, z, w, t]) => ({ p: [x, s * z], w, t })), MAT.foil, { k: 12, square: 0.5 });
    for (const [x, z, r] of [[0.078, 0.145, 0.0095], [0.101, 0.185, 0.013], [0.107, 0.228, 0.013], [0.102, 0.268, 0.011]]) { const c = circle([x, s * z], r, 16); c.forEach((p, i) => m.flat(at([x, s * z], 0.0195), at(p, 0.0195), at(c[(i + 1) % 16], 0.0195), MAT.dark)); m.poly(c.map((p) => at(p, 0.0198)), TONE.mid, 0.9, true); }
    plate(m, [[0.112, s * 0.315], [0.104, s * 0.365], [0.062, s * 0.385], [0.055, s * 0.335]], -0.031, 0.031, MAT.spar, TONE.hi, 1.1); // limb pocket
    m.ball([0.083, 0.032, s * 0.35], [0.009, 0.004, 0.009], MAT.dark, { steps: 6 });
  }
  sweep(m, [[-0.006, -0.062], [0.002, -0.03], [0.0, 0.0], [0.006, 0.03], [0.014, 0.058]].map(([x, z]) => ({ p: [x, z], w: 0.021, t: 0.023 })), MAT.crew, { k: 14, square: 0.9 }); // grip
  for (const z of [-0.04, -0.02, 0, 0.02]) m.seg([-0.018, 0.0155, z], [0.018, 0.0155, z + 0.004], TONE.faint, 0.8);
  m.tube([0.1, 0, -0.16], [0.36, 0, -0.18], 0.0075, 0.0075, MAT.dark, 9); m.tube([0.34, 0, -0.1785], [0.41, 0, -0.184], 0.016, 0.016, MAT.foil, 12); // stabiliser
  for (const x of [0.357, 0.374, 0.391]) m.ring([x, 0, -0.18 - (x - 0.36) * 0.08], 0.0165, "x", TONE.mid, 0.8, 14);
  m.box(0.07, 0.012, 0.098, 0.17, 0.02, 0.112, MAT.spar, TONE.mid, 0.9); m.ring([0.175, 0.016, 0.105], 0.027, "x", TONE.hi, 1.3, 22); // sight
  for (const z of [0.092, 0.1, 0.108]) m.seg([0.175, 0.043, z], [0.175, 0.014, z], TONE.mid, 0.9);
  m.tube([0.03, 0.0, 0.03], [0.045, 0.012, 0.004], 0.004, 0.003, MAT.foil, 6); // arrow rest
  m.tube([0.055, -0.012, 0.11], [-0.12, -0.026, 0.11], 0.0045, 0.0045, MAT.spar, 7); // cable guard
  return m;
}
export function compoundMoving(m, d, { closed, wobble = 0, held, work }) {
  const e = work + wobble, spin = spinAt(d), ax = [mix(AX0[0], AX1[0], e), mix(AX0[1], AX1[1], e)], nock = [-d, 0];
  for (const s of [-1, 1]) {
    const A = [ax[0], s * ax[1]], root = [0.085, s * 0.352], ctrl = [0.0 - 0.02 * e, s * (0.425 - 0.012 * e)];
    for (const y of [-0.0215, 0.0215]) // split limb
      sweep(m, Array.from({ length: 11 }, (_, i) => { const t = i / 10, q = 1 - t; return { p: [q * q * root[0] + 2 * q * t * ctrl[0] + t * t * A[0], q * q * root[1] + 2 * q * t * ctrl[1] + t * t * A[1]], w: 0.0095, t: 0.0075 - 0.002 * t }; }), MAT.paper, { y, k: 8, square: 0.45 });
    // Cam, with lightening holes and a smaller module that winds in the cables.
    const c = Math.cos(spin), n = Math.sin(spin), put = ([x, z]) => [A[0] + x * c - z * n, A[1] + s * (x * n + z * c)];
    const rim = CAM.map(put);
    plate(m, rim, -0.0065, 0.0065, MAT.spar, TONE.hi, 1.3);
    m.poly(CAM.map(([x, z]) => at(put([x * 0.86, z * 0.86]), 0.0072)), TONE.mid, 0.8, true);
    for (const [x, z, r] of [[0.035, 0.018, 0.012], [0.012, 0.034, 0.009], [0.03, -0.014, 0.008]]) { const q = circle([x, z], r, 14).map(put), o = put([x, z]); q.forEach((p, i) => m.flat(at(o, 0.0073), at(p, 0.0073), at(q[(i + 1) % 14], 0.0073), MAT.dark)); m.poly(q.map((p) => at(p, 0.0076)), TONE.mid, 0.9, true); }
    plate(m, circle([0.008, -0.006], 0.021, 18).map(put), 0.0065, 0.0125, MAT.paper, TONE.mid, 1);
    m.tube([A[0], -0.033, A[1]], [A[0], 0.033, A[1]], 0.0065, 0.0065, MAT.foil, 10); m.ring([A[0], 0.0335, A[1]], 0.0065, "y", TONE.hi, 1, 12);
    // The string leaves the rim where it is tangent to it, seen from the nocking point.
    let best = rim[0], turn = -1e9;
    for (const p of rim) { const v = Math.atan2(-(p[0] - nock[0]), s * (p[1] - nock[1])); if (v > turn) { turn = v; best = p; } }
    m.seg(at(best, 0), at(nock, 0), TONE.hi, 1.4);
    // Cables run from each module to the other limb, held aside by the guard.
    const far = [ax[0], -s * ax[1]], mod = put([0.008, 0.015]), y = -0.02 - (s > 0 ? 0.006 : 0);
    m.poly([at(mod, 0.0), [-0.105, y, 0.11 * s], [-0.105, y, -0.11 * s], at(far, 0.0)], TONE.mid, 1);
  }
  carriage(m, held ?? d, closed);
}

// ---- Hanging weights: 5 kg plates, as many as it takes to hold the string
export const PLATE = 0.034;
export function weightsInto(m, top, hang, plates, floor) { // top: where the rope leaves the pulley
  const x = top[0], y = top[1], z = floor ? 0.03 : top[2] - hang;
  const zBase = floor ? floor.z : z - 0.16 - Math.ceil(plates) * 0;
  m.seg(top, [x, y, zBase + 0.1 + plates * PLATE + 0.045], TONE.hi, 1.3);
  const n = 26, h = plates * PLATE, stem = zBase + 0.06 + h + 0.05;
  m.tube([x, y, zBase + 0.03], [x, y, stem], 0.009, 0.009, MAT.spar, 8); m.ring([x, y, stem + 0.022], 0.02, "y", TONE.hi, 1.3, 14);
  const slab = (r, a, b, mat) => { const ring = circle([x, y], r, n); ring.forEach((p, i) => { const q = ring[(i + 1) % n], u = norm(p[0] - x, p[1] - y), v = norm(q[0] - x, q[1] - y);
    for (const [c, k, zz] of [[p, u, a], [q, v, a], [q, v, b], [p, u, a], [q, v, b], [p, u, b]]) m.vertex([c[0], c[1], zz], [k[0], k[1], 0], mat);
    for (const c of [[x, y], p, q]) m.vertex([c[0], c[1], b], [0, 0, 1], mat); });
    m.poly(ring.map((p) => [p[0], p[1], b]), TONE.hi, 1.05, true); m.poly(ring.map((p) => [p[0], p[1], a]), TONE.hi, 1.05, true); };
  slab(0.075, zBase + 0.03, zBase + 0.045, MAT.spar);
  for (let i = 0; i < plates - 0.02; i++) { const a = zBase + 0.046 + i * PLATE, b = a + PLATE * Math.min(1, plates - i) - 0.003; slab(0.135, a, b, i % 2 ? MAT.foil : MAT.crew); }
  return zBase + 0.05 + h / 2;
}
