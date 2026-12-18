// Fits a (2R+1) square stencil whose transform is |k|, the deep-water dispersion operator: omega^2 = g |k|.
// Run by build.mjs; the weights are baked into the page.
export const R = 12;
export const target = (k) => 2.5 * Math.tanh((k / 2.5) * (1 + 0.1 * (k / 2.5) ** 2));
export function fitKernel() {
  const orbits = [];
  for (let a = 0; a <= R; a++) for (let b = 0; b <= a; b++) if (Math.hypot(a, b) <= R && a + b) {
    const set = new Set(); for (const [x, y] of [[a, b], [b, a]]) for (const s of [1, -1]) for (const t of [1, -1]) set.add(`${x * s + 0},${y * t + 0}`);
    orbits.push([...set].map((q) => q.split(",").map(Number)));
  }
  const n = orbits.length, A = Array.from({ length: n }, () => new Float64Array(n + 1));
  // Each orbit is paired with the centre cell so that a flat sea stays flat.
  for (let i = 0; i < 60; i++) for (let j = 0; j <= 8; j++) {
    const k = 0.04 + (Math.PI * 1.35 - 0.04) * (i / 59) ** 1.5, t = (j / 8) * Math.PI / 4, kx = k * Math.cos(t), ky = k * Math.sin(t);
    if (kx > Math.PI) continue;
    const w = 1 / (0.12 + k) ** 2;
    const f = orbits.map((o) => o.reduce((s, [x, y]) => s + Math.cos(kx * x + ky * y) - 1, 0)), y = target(k);
    for (let p = 0; p < n; p++) { for (let q = 0; q < n; q++) A[p][q] += w * f[p] * f[q]; A[p][n] += w * f[p] * y; }
  }
  for (let p = 0; p < n; p++) A[p][p] += 1e-4 * orbits[p].length;
  for (let p = 0; p < n; p++) {
    let m = p; for (let r = p + 1; r < n; r++) if (Math.abs(A[r][p]) > Math.abs(A[m][p])) m = r; [A[p], A[m]] = [A[m], A[p]];
    for (let r = 0; r < n; r++) if (r !== p) { const g = A[r][p] / A[p][p]; for (let c = p; c <= n; c++) A[r][c] -= g * A[p][c]; }
  }
  const size = 2 * R + 1, out = new Array(size * size).fill(0); let sum = 0;
  orbits.forEach((o, p) => { const w = A[p][n] / A[p][p]; for (const [x, y] of o) { out[(y + R) * size + x + R] = w; sum += w; } });
  out[R * size + R] = -sum;
  return out.map((v) => +v.toPrecision(6));
}
