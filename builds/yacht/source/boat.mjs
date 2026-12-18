// The yacht as triangles and lines, in metres. x forward, y to starboard, z up, origin at the waterline amidships.
// Vertex: x y z  nx ny nz  material  outline      Line end: ax ay az  bx by bz  side end  tone width
export const MAT = { paper: 0, deck: 1, dark: 2, sail: 3, foil: 4, crew: 5, spar: 6, kite: 7 };
export const TONE = { hi: 0, mid: 1, lo: 2, faint: 3, sail: 4 };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

export class Mesh {
  constructor() { this.tri = []; this.line = []; }
  clear() { this.tri.length = 0; this.line.length = 0; }
  vertex(p, n, mat, out = 0) { this.tri.push(p[0], p[1], p[2], n[0], n[1], n[2], mat, out); }
  flat(a, b, c, mat) { const n = unit(cross(sub(b, a), sub(c, a))); this.vertex(a, n, mat); this.vertex(b, n, mat); this.vertex(c, n, mat); }
  quad(a, b, c, d, mat) { this.flat(a, b, c, mat); this.flat(a, c, d, mat); }
  seg(a, b, tone = 1, width = 1) {
    const L = this.line;
    for (const [side, end] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) L.push(a[0], a[1], a[2], b[0], b[1], b[2], side, end, tone, width);
  }
  poly(points, tone = 1, width = 1, closed = false) {
    for (let i = 1; i < points.length; i++) this.seg(points[i - 1], points[i], tone, width);
    if (closed) this.seg(points[points.length - 1], points[0], tone, width);
  }
  // A grid of points with smooth normals; `out` marks it for the silhouette pass.
  grid(rows, mat, { flip = 1, out = 1, wrapU = false } = {}) {
    const R = rows.length, C = rows[0].length;
    const normal = rows.map((row, i) => row.map((p, j) => {
      const u = sub(rows[Math.min(i + 1, R - 1)][j], rows[Math.max(i - 1, 0)][j]);
      const v = wrapU ? sub(row[(j + 1) % (C - 1)], row[(j - 1 + C - 1) % (C - 1)]) : sub(row[Math.min(j + 1, C - 1)], row[Math.max(j - 1, 0)]);
      const n = unit(cross(u, v));
      return [n[0] * flip, n[1] * flip, n[2] * flip];
    }));
    for (let i = 0; i + 1 < R; i++) for (let j = 0; j + 1 < C; j++)
      for (const [a, b] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]) this.vertex(rows[a][b], normal[a][b], mat, out);
  }
  ball(c, r, mat, { steps = 10, dir = [0, 0, 1] } = {}) {
    const rows = [];
    const z = unit(dir), x = unit(cross(z, Math.abs(z[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0])), y = cross(z, x);
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI, s = Math.sin(a), h = Math.cos(a), row = [];
      for (let j = 0; j <= steps * 2; j++) {
        const b = (j / (steps * 2)) * Math.PI * 2;
        const q = [Math.cos(b) * s * r[0], Math.sin(b) * s * r[1], h * r[2]];
        row.push([0, 1, 2].map((k) => c[k] + x[k] * q[0] + y[k] * q[1] + z[k] * q[2]));
      }
      rows.push(row);
    }
    const R = rows.length, C = rows[0].length;
    const nor = (p) => { const d = sub(p, c); const l = [x, y, z].map((e, k) => (d[0] * e[0] + d[1] * e[1] + d[2] * e[2]) / (r[k] * r[k])); return unit([0, 1, 2].map((k) => x[k] * l[0] + y[k] * l[1] + z[k] * l[2])); };
    for (let i = 0; i + 1 < R; i++) for (let j = 0; j + 1 < C; j++)
      for (const [a, b] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]) this.vertex(rows[a][b], nor(rows[a][b]), mat, 1);
  }
  // A round bar from a to b, capped at b.
  tube(a, b, r0, r1, mat, steps = 10, squash = 1) {
    const z = unit(sub(b, a)), x = unit(cross(z, Math.abs(z[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0])), y = cross(z, x);
    const at = (p, r, j) => { const t = (j / steps) * Math.PI * 2; return [0, 1, 2].map((k) => p[k] + (x[k] * Math.cos(t) * squash + y[k] * Math.sin(t)) * r); };
    const nor = (j) => { const t = (j / steps) * Math.PI * 2; return unit([0, 1, 2].map((k) => x[k] * Math.cos(t) / squash + y[k] * Math.sin(t))); };
    for (let j = 0; j < steps; j++) {
      const A = at(a, r0, j), B = at(b, r1, j), C = at(b, r1, j + 1), D = at(a, r0, j + 1), n = nor(j), m = nor(j + 1);
      this.vertex(A, n, mat, 1); this.vertex(B, n, mat, 1); this.vertex(C, m, mat, 1);
      this.vertex(A, n, mat, 1); this.vertex(C, m, mat, 1); this.vertex(D, m, mat, 1);
      this.vertex(b, z, mat); this.vertex(B, z, mat); this.vertex(C, z, mat);
    }
  }
  // An upright post with a ringed top, for winches and pedestals.
  post(c, r, h, mat, steps = 14) {
    const b = [c[0], c[1], c[2] + h];
    this.tube(c, b, r, r, mat, steps);
    const ring = []; for (let j = 0; j < steps; j++) { const t = (j / steps) * Math.PI * 2; ring.push([b[0] + Math.cos(t) * r, b[1] + Math.sin(t) * r, b[2]]); }
    this.poly(ring, TONE.mid, 0.8, true);
  }
  box(x0, y0, z0, x1, y1, z1, mat, tone = TONE.mid, width = 0.8) {
    const p = (x, y, z) => [x ? x1 : x0, y ? y1 : y0, z ? z1 : z0];
    const face = (a, b, c, d, n) => { for (const q of [a, b, c, a, c, d]) this.vertex(q, n, mat); };
    face(p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1), [0, 0, 1]);
    face(p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1), [0, -1, 0]);
    face(p(0, 1, 0), p(1, 1, 0), p(1, 1, 1), p(0, 1, 1), [0, 1, 0]);
    face(p(0, 0, 0), p(0, 1, 0), p(0, 1, 1), p(0, 0, 1), [-1, 0, 0]);
    face(p(1, 0, 0), p(1, 1, 0), p(1, 1, 1), p(1, 0, 1), [1, 0, 0]);
    this.poly([p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)], tone, width, true);
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) this.seg(p(a, b, 0), p(a, b, 1), tone, width);
  }
  ring(c, r, axis, tone, width, steps = 24) {
    const pts = [];
    for (let j = 0; j < steps; j++) { const t = (j / steps) * Math.PI * 2, u = Math.cos(t) * r, v = Math.sin(t) * r; pts.push(axis === "x" ? [c[0], c[1] + u, c[2] + v] : axis === "z" ? [c[0] + u, c[1] + v, c[2]] : [c[0] + u, c[1], c[2] + v]); }
    this.poly(pts, tone, width, true);
  }
}

// Smooth curve through [t, value] knots (monotone cubic).
function curve(knots) {
  const n = knots.length, m = [], d = [];
  for (let i = 0; i + 1 < n; i++) d.push((knots[i + 1][1] - knots[i][1]) / (knots[i + 1][0] - knots[i][0]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i + 1 < n; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  return (t) => {
    let i = 0; while (i < n - 2 && t > knots[i + 1][0]) i++;
    const [x0, y0] = knots[i], [x1, y1] = knots[i + 1], h = x1 - x0, s = Math.min(1, Math.max(0, (t - x0) / h));
    return y0 * (1 + 2 * s) * (1 - s) ** 2 + m[i] * h * s * (1 - s) ** 2 + y1 * s * s * (3 - 2 * s) + m[i + 1] * h * s * s * (s - 1);
  };
}
const beam = curve([[-6, 1.78], [-4, 2.0], [-1.6, 2.08], [0.8, 1.86], [3, 1.22], [4.8, 0.55], [5.6, 0.22], [6, 0.035]]);
const sheer = curve([[-6, 1.1], [0, 1.16], [6, 1.46]]);
const belly = curve([[-6, 0.16], [-4.4, -0.14], [-1.4, -0.44], [1.4, -0.44], [3.8, -0.3], [5.4, -0.12], [6, -0.04]]);
const hullPoint = (x, a, side) => {
  const s = Math.sin(a * Math.PI / 2), c = 1 - Math.cos(a * Math.PI / 2);
  return [x, side * beam(x) * s ** 0.72, belly(x) + (sheer(x) - belly(x)) * c ** 1.08];
};
const hullAt = (x, z, side) => { let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (hullPoint(x, m, 1)[2] < z) lo = m; else hi = m; } return hullPoint(x, lo, side); };
const deckZ = (x, y) => sheer(x) + 0.09 * (1 - Math.min(1, (y / beam(x)) ** 2));
const PIT = { x: -1.9, y: 1.12, z: 0.6 };
export const MAST = { x: 0.9, foot: 1.5, top: 18.4, hounds: 15.8 };
export const STEM = [5.75, 0, 1.46];
export const SPRIT = [7.7, 0, 1.5];
export const GOOSE = [0.72, 0, 2.55];

export function hullMesh() {
  const m = new Mesh();
  const xs = []; for (let i = 0; i <= 40; i++) xs.push(-6 + 12 * (1 - (1 - i / 40) ** 1.15));
  xs.push(PIT.x); xs.sort((a, b) => a - b);
  for (const side of [-1, 1]) {
    m.grid(xs.map((x) => Array.from({ length: 17 }, (_, j) => hullPoint(x, j / 16, side))), MAT.paper, { flip: side });
    m.poly(xs.map((x) => hullPoint(x, 1, side)), TONE.hi, 1.5);
    for (const [z, tone, w] of [[0.14, TONE.lo, 0.8], [0.22, TONE.lo, 0.8]]) m.poly(xs.filter((x) => x < 5.96).map((x) => hullAt(x, z, side * 1.004)), tone, w);
    m.poly(xs.filter((x) => x > -5.9).map((x) => { const p = hullAt(x, sheer(x) - 0.16, side * 1.004); return p; }), TONE.faint, 0.8);
    // Hull windows.
    for (const [a, b] of [[-1.2, 0.1], [0.5, 1.7]]) {
      const n = 6, top = [], low = [];
      for (let i = 0; i <= n; i++) { const x = mix(a, b, i / n); top.push(hullAt(x, 0.9, side * 1.008)); low.push(hullAt(x, 0.7, side * 1.008)); }
      for (let i = 0; i < n; i++) m.quad(low[i], low[i + 1], top[i + 1], top[i], MAT.dark);
      m.poly([...top, ...low.reverse()], TONE.mid, 0.7, true);
    }
    // Side decks, or the whole half deck ahead of the cockpit.
    const rows = xs.map((x) => { const inner = x <= PIT.x ? PIT.y : 0, b = beam(x); return Array.from({ length: 6 }, (_, j) => { const y = mix(Math.min(inner, b), b, j / 5); return [x, side * y, deckZ(x, y)]; }); });
    const cut = xs.indexOf(PIT.x);
    m.grid(rows.slice(0, cut + 1), MAT.deck, { flip: side, out: 0 });
    const ahead = rows.slice(cut).map((row, i) => i ? row : Array.from({ length: 6 }, (_, j) => { const y = beam(PIT.x) * j / 5; return [PIT.x, side * y, deckZ(PIT.x, y)]; }));
    m.grid(ahead, MAT.deck, { flip: side, out: 0 });
    // Cockpit sides and seats.
    const well = xs.filter((x) => x <= PIT.x);
    for (let i = 0; i + 1 < well.length; i++) { const a = well[i], b = well[i + 1], y = side * PIT.y; m.quad([a, y, PIT.z], [b, y, PIT.z], [b, y, deckZ(b, PIT.y)], [a, y, deckZ(a, PIT.y)], MAT.paper); }
    m.poly(well.map((x) => [x, side * PIT.y, deckZ(x, PIT.y)]), TONE.mid, 1);
    m.seg([-6, side * PIT.y, PIT.z], [PIT.x, side * PIT.y, PIT.z], TONE.lo, 0.8);
    m.box(-4.1, side > 0 ? 0.66 : -PIT.y, PIT.z, PIT.x, side > 0 ? PIT.y : -0.66, PIT.z + 0.36, MAT.deck, TONE.mid, 0.8);
    for (let k = 1; k < 4; k++) m.seg([-4.1 + 0.02, side * (0.66 + k * 0.115), PIT.z + 0.365], [PIT.x - 0.02, side * (0.66 + k * 0.115), PIT.z + 0.365], TONE.faint, 0.7);
    // Transom corner, winches, cleats, stanchions, lifelines.
    const tr = Array.from({ length: 17 }, (_, j) => hullPoint(-6, j / 16, side));
    for (let j = 0; j + 1 < tr.length; j++) {
      const inA = tr[j], inB = tr[j + 1], lid = (p) => Math.abs(p[1]) < PIT.y ? Math.max(PIT.z, p[2]) : deckZ(-6, p[1]);
      m.quad([-6, inA[1], Math.max(inA[2], lid(inA))], [-6, inB[1], Math.max(inB[2], lid(inB))], inB, inA, MAT.paper);
    }
    m.poly(tr, TONE.hi, 1.3);
    m.poly([[-6, 0, PIT.z], [-6, side * PIT.y, PIT.z], [-6, side * PIT.y, deckZ(-6, PIT.y)], [-6, side * beam(-6), sheer(-6)]], TONE.mid, 1);
    for (const [x, y, r] of [[-3.0, 1.42, 0.15], [-4.5, 1.46, 0.13], [-1.5, 0.82, 0.11]]) m.post([x, side * y, deckZ(x, y) + (x > PIT.x ? 0.36 : 0)], r, 0.2, MAT.spar);
    const posts = [-5.5, -3.9, -2.2, -0.4, 1.5, 3.3], heads = posts.map((x) => [x, side * (beam(x) - 0.08), sheer(x) + 0.62]);
    posts.forEach((x, i) => m.seg([x, side * (beam(x) - 0.08), sheer(x)], heads[i], TONE.mid, 1));
    m.poly([...heads, [4.75, side * 0.62, 2.02]], TONE.lo, 0.7);
    m.poly([...heads.map((p) => [p[0], p[1], p[2] - 0.3]), [4.75, side * 0.6, 1.74]], TONE.lo, 0.7);
    m.poly([[4.75, side * 0.56, sheer(4.75)], [4.75, side * 0.62, 2.02], [5.5, side * 0.34, 2.06], [5.85, 0, 2.08]], TONE.mid, 1.2);
    m.seg([5.5, side * 0.2, sheer(5.5)], [5.5, side * 0.34, 2.06], TONE.mid, 1);
    m.poly([[-5.5, side * (beam(-5.5) - 0.08), sheer(-5.5) + 0.62], [-5.95, side * 1.6, 1.72], [-5.95, side * 1.16, 1.72], [-5.95, side * 1.16, 1.16]], TONE.mid, 1.2);
    // Wheels.
    m.box(-4.86, side * 0.74 - 0.09, PIT.z, -4.68, side * 0.74 + 0.09, 1.25, MAT.paper, TONE.lo, 0.8);
    // Jib track, hull-side chainplates.
    m.seg([-1.2, side * 1.26, deckZ(-1.2, 1.26) + 0.02], [1.2, side * 1.02, deckZ(1.2, 1.02) + 0.02], TONE.mid, 1);
  }
  m.seg([6, 0, belly(6)], [6, 0, sheer(6)], TONE.hi, 1.5);
  m.quad([-6, -PIT.y, PIT.z], [PIT.x, -PIT.y, PIT.z], [PIT.x, PIT.y, PIT.z], [-6, PIT.y, PIT.z], MAT.deck);
  for (let k = -4; k <= 4; k++) m.seg([-5.98, k * 0.13, PIT.z + 0.005], [PIT.x, k * 0.13, PIT.z + 0.005], TONE.faint, 0.7);
  m.quad([PIT.x, -PIT.y, PIT.z], [PIT.x, PIT.y, PIT.z], [PIT.x, PIT.y, deckZ(PIT.x, PIT.y)], [PIT.x, -PIT.y, deckZ(PIT.x, PIT.y)], MAT.paper);
  m.box(-3.5, -0.2, PIT.z, -2.7, 0.2, 1.12, MAT.deck, TONE.mid, 0.8); // cockpit table and mainsheet block
  m.box(-5.06, -1.04, PIT.z, -4.98, 1.04, PIT.z + 0.06, MAT.spar, TONE.mid, 0.8); // traveller

  // Coachroof with a dark window band.
  const roofW = curve([[-1.9, 1.06], [0, 1.0], [2, 0.74], [3.5, 0.42]]), roofH = curve([[-1.9, 0.44], [0, 0.42], [2, 0.26], [3.5, 0.02]]);
  const rx = Array.from({ length: 14 }, (_, i) => -1.9 + 5.4 * i / 13);
  const top = (x, y) => deckZ(x, 0) + roofH(x) + 0.05 * (1 - (y / roofW(x)) ** 2);
  for (const side of [-1, 1]) {
    m.grid(rx.map((x) => [0, 0.5, 1].map((t) => { const y = t * (roofW(x) - 0.1); return [x, side * y, top(x, y)]; })), MAT.deck, { flip: side, out: 0 });
    for (let i = 0; i + 1 < rx.length; i++) {
      const a = rx[i], b = rx[i + 1], lo = (x) => [x, side * roofW(x), deckZ(x, roofW(x))], hi = (x) => [x, side * (roofW(x) - 0.1), top(x, roofW(x) - 0.1)];
      m.quad(lo(a), lo(b), hi(b), hi(a), MAT.paper);
      if (a > -1.6 && b < 2.2) { const w = (x, t) => { const p = mix3(lo(x), hi(x), t); return [p[0], p[1] + side * 0.012, p[2]]; }; m.quad(w(a, 0.3), w(b, 0.3), w(b, 0.8), w(a, 0.8), MAT.dark); }
    }
    m.poly(rx.map((x) => [x, side * (roofW(x) - 0.1), top(x, roofW(x) - 0.1)]), TONE.mid, 1);
    m.poly(rx.map((x) => [x, side * roofW(x), deckZ(x, roofW(x))]), TONE.lo, 0.8);
    for (const y of [0.34, 0.5]) m.poly(rx.filter((x) => x < 0.9).map((x) => [x, side * y, top(x, y) + 0.012]), TONE.faint, 0.7); // halyards led aft
  }
  const aft = (y) => [-1.9, y, top(-1.9, y)];
  m.quad([-1.9, -1.06, deckZ(-1.9, 1.06)], [-1.9, 1.06, deckZ(-1.9, 1.06)], aft(0.96), aft(-0.96), MAT.paper);
  m.poly([[-1.9, -1.06, deckZ(-1.9, 1.06)], aft(-0.96), aft(0), aft(0.96), [-1.9, 1.06, deckZ(-1.9, 1.06)]], TONE.mid, 1);
  m.quad([-1.91, -0.3, PIT.z + 0.1], [-1.91, 0.3, PIT.z + 0.1], [-1.91, 0.3, 1.6], [-1.91, -0.3, 1.6], MAT.dark);
  m.poly([[-1.92, -0.3, PIT.z + 0.1], [-1.92, -0.3, 1.6], [-1.92, 0.3, 1.6], [-1.92, 0.3, PIT.z + 0.1]], TONE.mid, 0.9, true);
  const lid = (x0, x1, w, at) => { const c = [[x0, -w], [x1, -w], [x1, w], [x0, w]].map(([x, y]) => [x, y, at(x, y) + 0.03]); m.quad(...c, MAT.dark); m.poly(c, TONE.mid, 0.9, true); };
  lid(-1.8, -0.9, 0.34, top); lid(-0.45, 0.1, 0.27, top); lid(1.55, 2.1, 0.27, top); lid(3.85, 4.45, 0.28, deckZ);

  // Rig.
  m.tube([MAST.x, 0, MAST.foot], [MAST.x, 0, MAST.top], 0.13, 0.075, MAT.spar, 12, 1);
  m.tube([4.6, 0, 1.47], SPRIT, 0.075, 0.05, MAT.spar, 10);
  const tips = [[6.9, 1.12], [11.1, 0.86]].map(([z, y]) => [z, y]);
  for (const side of [-1, 1]) {
    const plate = [0.35, side * 1.86, sheer(0.35)], arms = tips.map(([z, y]) => [0.42, side * y, z - 0.04]);
    arms.forEach((p, i) => m.tube([MAST.x, 0, tips[i][0]], p, 0.05, 0.03, MAT.spar, 6));
    m.poly([plate, arms[0], arms[1], [MAST.x, 0, MAST.hounds]], TONE.mid, 1);
    m.seg([0.42, side * 1.8, sheer(0.35)], [MAST.x, 0, tips[0][0] - 0.2], TONE.lo, 0.8);
    m.seg(arms[0], [MAST.x, 0, tips[1][0] - 0.2], TONE.lo, 0.8);
  }
  m.seg([6, 0, 0.5], SPRIT, TONE.lo, 0.9);
  m.seg([MAST.x, 0, MAST.top], [MAST.x - 0.35, 0.05, MAST.top + 0.75], TONE.lo, 0.8);
  m.ball([5.2, 0, 1.6], [0.12, 0.12, 0.1], MAT.spar, { steps: 6 });
  return m;
}

// Sail surface from a luff line, a chord direction and a belly. side is +1 or -1 for the side the belly blows to.
function sail(m, { luff, chord, angle, twist, belly: depth, flap, t, rows = 18, cols = 12, mat, tone, battens = 0, seams = 0, drop = 0 }) {
  const grid = [];
  for (let i = 0; i <= rows; i++) {
    const v = i / rows, root = luff(v), c = chord(v), row = [];
    const a = angle + twist * v;
    const dir = [-Math.cos(a), -Math.sin(a)], nor = [-Math.sin(a), Math.cos(a)];
    for (let j = 0; j <= cols; j++) {
      const u = j / cols, shape = 4 * u * (1 - u) * (1.25 - 0.5 * u);
      const wave = flap * c * 0.075 * u * Math.sin(u * 8.5 - t * 13 + v * 4) + flap * c * 0.03 * u * Math.sin(u * 15 - t * 21 - v * 7);
      const push = depth * c * shape * (0.5 + 0.5 * Math.sin(Math.PI * Math.min(1, v * 1.15 + 0.12))) + wave;
      row.push([root[0] + dir[0] * u * c + nor[0] * push, root[1] + dir[1] * u * c + nor[1] * push, root[2] - drop * u * (1 - v)]);
    }
    grid.push(row);
  }
  m.grid(grid, mat, { out: 0 });
  m.poly(grid.map((r) => r[0]), tone, 1.2); m.poly(grid.map((r) => r[cols]), tone, 1.6);
  m.poly(grid[0], tone, 1.5); m.poly(grid[rows], tone, 1.4);
  for (let k = 1; k <= battens; k++) m.poly(grid[Math.round(k * rows / (battens + 1))], TONE.mid, 0.9);
  for (let k = 1; k <= seams; k++) { const j = Math.round(k * cols / (seams + 1)); m.poly(grid.map((r) => r[j]), TONE.faint, 0.8); }
  return grid;
}

const foil = (c, x, y, z, turn = 0) => Array.from({ length: 17 }, (_, j) => {
  const a = (j / 16) * Math.PI * 2, u = (1 + Math.cos(a)) / 2, w = 0.6 * (1.4845 * Math.sqrt(u) - 0.63 * u - 1.758 * u * u + 1.4215 * u ** 3 - 0.5075 * u ** 4) * 1.15 * 0.16 * 1.6;
  const px = c * (0.35 - u), py = Math.sign(Math.sin(a)) * c * Math.abs(w) * (Math.abs(Math.sin(a)) < 1e-6 ? 0 : 1);
  return [x + px * Math.cos(turn) - py * Math.sin(turn), y + px * Math.sin(turn) + py * Math.cos(turn), z];
});

// Everything that moves against the hull. s is the state from model.mjs, look is { t, flap, crew }.
export function movingMesh(m, s, look) {
  m.clear();
  const side = -Math.sign(s.boom || 1);
  const full = Math.max(-1, Math.min(1, s.boom / 0.12)); // belly passes smoothly through zero in a tack
  const flat = 0.55 + 0.45 * s.power;
  const t = look.t;

  // Boom, vang, mainsheet, main.
  const boomDir = [-Math.cos(s.boom), -Math.sin(s.boom)], end = [GOOSE[0] + boomDir[0] * 5.35, GOOSE[1] + boomDir[1] * 5.35, GOOSE[2] + 0.06];
  m.tube(GOOSE, end, 0.11, 0.09, MAT.spar, 10);
  const mid = (k, z = 0) => [GOOSE[0] + boomDir[0] * k, GOOSE[1] + boomDir[1] * k, GOOSE[2] + z];
  m.seg([MAST.x - 0.12, 0, 1.75], mid(1.5, -0.1), TONE.mid, 1.4);
  m.seg(mid(5.1, -0.08), [-5.02, Math.max(-0.9, Math.min(0.9, -s.boom * 0.8)), 0.68], TONE.mid, 1);
  const tip = 17.95;
  const main = sail(m, {
    luff: (v) => [MAST.x - 0.14, 0, 2.72 + (tip - 2.72) * v],
    chord: (v) => 5.15 * (1 - 0.72 * v ** 1.55) ,
    angle: s.boom, twist: s.boom * 0.28 + full * 0.1, belly: -full * 0.105 * flat, flap: look.flap, t, mat: MAT.sail, tone: TONE.sail, battens: 5, seams: 2, rows: 24,
  });
  m.poly(main[8].map((p, j) => mix3(p, main[9][j], 0.4)), TONE.faint, 0.8);

  // Jib, furled as the gennaker fills.
  const jib = 1 - Math.min(1, s.gennaker * 1.8);
  const stay = (v) => mix3([STEM[0] - 0.05, 0, STEM[2] + 0.25], [MAST.x + 0.12, 0, MAST.hounds - 0.3], v);
  m.seg(STEM, stay(0), TONE.hi, 1.2); m.seg(stay(1), [MAST.x, 0, MAST.hounds], TONE.hi, 1.2);
  if (jib > 0.02) {
    const a = Math.sign(s.boom || 1) * Math.min(0.95, Math.abs(s.boom) * 0.9 + 0.1 * Math.min(1, Math.abs(full)));
    const g = sail(m, {
      luff: stay, chord: (v) => Math.max(0.04, 5.0 * jib * (1 - v) ** 0.96 + 0.1), angle: a, twist: a * 0.25 + full * 0.08, belly: -full * 0.13 * flat, flap: look.flap * 1.1, t: t + 0.3, mat: MAT.sail, tone: TONE.sail, battens: 3, seams: 1, drop: -0.25,
    });
    const clew = g[0][g[0].length - 1];
    m.seg(clew, [-0.5, side * 1.2 * 1, 1.28], TONE.mid, 1);
    m.seg([-0.5, side * 1.2, 1.28], [-3.0, side * 1.42, 1.35], TONE.lo, 0.8);
  } else m.tube(stay(0), stay(1), 0.09, 0.05, MAT.sail, 8);

  // Gennaker from the bowsprit.
  if (s.gennaker > 0.03) {
    const e = s.gennaker, grow = e * e * (3 - 2 * e);
    const a = Math.sign(s.boom || 1) * (0.5 + Math.abs(s.boom) * 0.52);
    const head = [MAST.x + 0.25, 0, 2.2 + (17.5 - 2.2) * Math.min(1, e * 1.6)];
    const bow = (v) => { const p = mix3([SPRIT[0], 0, SPRIT[2] + 0.25], head, v), k = Math.sin(Math.PI * v) * grow; return [p[0] + k * 1.15, p[1] - Math.sin(a) * k * 1.0 , p[2]]; };
    const g = sail(m, {
      luff: bow, chord: (v) => 0.12 + grow * 7.4 * Math.max(0, 1 - v) ** 0.62 * (0.92 + 0.35 * Math.sin(Math.PI * Math.min(1, v * 1.1))), angle: a, twist: a * 0.16, belly: -Math.sign(s.boom || 1) * 0.25 * grow, flap: look.flap * 0.6 + (1 - grow) * 1.4, t: t * 0.6, mat: MAT.kite, tone: TONE.sail, seams: 3, battens: 4, rows: 22, cols: 16, drop: -1.1 * grow,
    });
    m.seg(g[0][16], [-5.3, side * 1.6, 1.35], TONE.mid, 1);
  }

  // Fin, bulb and rudders. With the keel up the fin slides into the hull.
  const span = 0.16 + 0.84 * s.keel, zTop = -0.36, zTip = zTop - 1.95 * span;
  m.grid([foil(1.5, 0.35, 0, zTop), foil(1.12, 0.3, 0, mix(zTop, zTip, 0.35)), foil(0.86, 0.2, 0, zTip)], MAT.foil, { flip: -1 });
  m.ball([0.05, 0, zTip - 0.12], [0.24, 0.2, 1.4], MAT.foil, { dir: [1, 0, 0], steps: 12 });
  for (const y of [-1, 1]) {
    const tilt = y * 0.22, turn = -s.rudder;
    m.grid([foil(0.6, -5.1, y * 1.05, 0.1, turn), foil(0.52, -5.1, y * 1.05 + tilt * 0.7, -0.8, turn), foil(0.36, -5.08, y * 1.05 + tilt * 1.4, -1.6, turn)], MAT.foil, { flip: -1 });
    const c = [-4.66, y * 0.74, 1.32], r = 0.46;
    m.ring(c, r, "x", TONE.hi, 1.4);
    for (let k = 0; k < 5; k++) { const b = k * Math.PI * 0.4 + s.rudder * 5; m.seg(c, [c[0], c[1] + Math.cos(b) * r, c[2] + Math.sin(b) * r], TONE.mid, 0.8); }
  }

  // Crew on the windward rail, and one at the windward wheel.
  const w = look.crew;
  const person = (x, y, z, lean, seated) => {
    const hip = [x, y, z], chest = [x, y + lean * 0.22, z + 0.36], head = [x + 0.03, y + lean * 0.3, z + 0.74];
    m.ball(mix3(hip, chest, 0.62), [0.19, 0.24, 0.37], MAT.crew, { dir: sub(chest, hip), steps: 7 });
    m.ball(head, [0.135, 0.135, 0.15], MAT.paper, { steps: 7 });
    if (seated) for (const dx of [-0.09, 0.09]) { m.tube([x + dx, y, z + 0.06], [x + dx, y + lean * 0.4, z + 0.04], 0.075, 0.065, MAT.crew, 6); m.tube([x + dx, y + lean * 0.4, z + 0.04], [x + dx, y + lean * 0.44, z - 0.36], 0.06, 0.05, MAT.crew, 6); }
    else for (const dy of [-0.1, 0.1]) m.tube([x, y + dy, z + 0.05], [x, y + dy, z - 0.72], 0.08, 0.06, MAT.crew, 6);
  };
  const rail = (x) => beam(x) - 0.22;
  const lift = 0.7 * (1 - w * w); // they cross the boat over the coachroof during a tack
  for (const x of [-1.15, -0.25, 0.65 - 0.9 * (1 - Math.abs(w)), 1.75]) person(x, w * rail(x), sheer(x) + 0.16 + lift * 0.8, Math.sign(w || 1) * Math.min(1, Math.abs(w) * 1.2), Math.abs(w) > 0.55);
  person(-5.2, w * 0.74, PIT.z + 0.78, Math.sign(w || 1) * 0.35, false);

  // Masthead vane, pointing into the wind the boat feels.
  const awa = s.forces ? s.forces.awa : 0, vx = Math.cos(awa), vy = Math.sin(awa), z = MAST.top + 0.42;
  m.seg([MAST.x, 0, MAST.top], [MAST.x, 0, z], TONE.mid, 1);
  m.seg([MAST.x - vx * 0.5, -vy * 0.5, z], [MAST.x + vx * 0.6, vy * 0.6, z], TONE.hi, 1.6);
  for (const q of [0.45, -0.45]) m.seg([MAST.x + vx * 0.6, vy * 0.6, z], [MAST.x + Math.cos(awa + q) * 0.32, Math.sin(awa + q) * 0.32, z], TONE.hi, 1.4);
  return m;
}
