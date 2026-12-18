// Triangles and lines in metres, shared by both bows and their stands.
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
    for (const z of [0, 1]) this.poly([p(0, 0, z), p(1, 0, z), p(1, 1, z), p(0, 1, z)], tone, width, true);
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) this.seg(p(a, b, 0), p(a, b, 1), tone, width);
  }
  ring(c, r, axis, tone, width, steps = 24) {
    const pts = [];
    for (let j = 0; j < steps; j++) { const t = (j / steps) * Math.PI * 2, u = Math.cos(t) * r, v = Math.sin(t) * r; pts.push(axis === "x" ? [c[0], c[1] + u, c[2] + v] : axis === "z" ? [c[0] + u, c[1] + v, c[2]] : [c[0] + u, c[1], c[2] + v]); }
    this.poly(pts, tone, width, true);
  }
}

