// A small Viking longship after Skuldelev 5: 17.3 m long, 2.5 m wide, 0.6 m deep in the water.
// Same frame as boat.mjs: metres, x forward, y to starboard, z up, origin at the waterline amidships.
import { Mesh, MAT, TONE } from "./boat.mjs";
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [0, 1, 2].map((k) => mix(a[k], b[k], t));
const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a, b) => a.map((v, k) => v - b[k]);

const half = (t) => 1.25 * Math.max(0, 1 - Math.abs(t) ** 2.7) ** 0.8 + 0.035;
const rail = (t) => 0.62 + 1.05 * Math.abs(t) ** 3.4;
const keel = (t) => -0.58 + 0.2 * Math.abs(t) ** 5;
// t runs stern to bow, a runs keel to rail. The ends sweep up in a curve, the same at both ends.
export function plank(t, a, side) {
  const s = Math.sin((a * Math.PI) / 2), c = 1 - Math.cos((a * Math.PI) / 2);
  return [6.5 * t + 1.85 * Math.sign(t) * Math.abs(t) ** 4 * s, side * half(t) * (0.82 * s + 0.18 * a), keel(t) + (rail(t) - keel(t)) * (0.62 * c + 0.38 * a)];
}
const ts = Array.from({ length: 41 }, (_, i) => { const q = -1 + i / 20; return Math.sign(q) * (1 - (1 - Math.abs(q)) ** 1.25); });
const DECK = 0.27;
const inner = (t) => { let lo = 0, hi = 1; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (plank(t, m, 1)[2] < DECK) lo = m; else hi = m; } return plank(t, lo, 1)[1] - 0.03; };
const tAt = (x, a) => { let lo = -1, hi = 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (plank(m, a, 1)[0] < x) lo = m; else hi = m; } return lo; };
export const YARD = { x: 0.35, z: 8.55, half: 3.95 };
export const MASTHEAD = 10.1;

function carving(m, points, radii, mat) { // a smooth tapering neck through points
  for (let i = 0; i + 1 < points.length; i++) m.tube(points[i], points[i + 1], radii[i], radii[i + 1], mat, 9);
  points.forEach((p, i) => { if (i) m.ball(p, [radii[i], radii[i], radii[i]], mat, { steps: 6 }); });
}
function disc(m, c, n, r, mat, spokes) { // a round shield with a rim and an iron boss
  const x = unit(cross(n, [0, 0, 1])), y = cross(n, x), k = 22;
  const at = (a, q, up = 0) => [0, 1, 2].map((i) => c[i] + (x[i] * Math.cos(a) + y[i] * Math.sin(a)) * q + n[i] * up);
  for (let j = 0; j < k; j++) {
    const a = (j / k) * Math.PI * 2, b = ((j + 1) / k) * Math.PI * 2;
    m.vertex(c.map((v, i) => v + n[i] * 0.05), n, mat); m.vertex(at(a, r), n, mat); m.vertex(at(b, r), n, mat);
  }
  m.poly(Array.from({ length: k }, (_, j) => at((j / k) * Math.PI * 2, r, 0.01)), TONE.hi, 1.1, true);
  if (spokes) for (let j = 0; j < 4; j++) m.seg(at((j * Math.PI) / 2 + 0.78, r * 0.34, 0.05), at((j * Math.PI) / 2 + 0.78, r * 0.96, 0.02), TONE.mid, 0.8);
  m.ball(c.map((v, i) => v + n[i] * 0.06), [r * 0.24, r * 0.24, r * 0.24], MAT.spar, { steps: 5 });
}

export function longshipMesh() {
  const m = new Mesh();
  for (const side of [-1, 1]) {
    m.grid(ts.map((t) => Array.from({ length: 17 }, (_, j) => plank(t, j / 16, side))), MAT.paper, { flip: side });
    // Overlapping strakes, the clinker planking, drawn on both faces of the hull.
    for (const a of [0.3, 0.42, 0.54, 0.66, 0.78, 0.9]) for (const [w, tone] of [[1.006, TONE.mid], [0.985, TONE.faint]]) m.poly(ts.map((t) => { const p = plank(t, a, side); return [p[0], p[1] * w + side * (w > 1 ? 0.006 : -0.006), p[2]]; }), tone, 0.9);
    m.poly(ts.map((t) => plank(t, 1, side)), TONE.hi, 1.7);
    m.poly(ts.filter((t) => Math.abs(t) < 0.93).map((t) => { const p = plank(t, 1, side); return [p[0], p[1] - side * 0.07, p[2] + 0.01]; }), TONE.mid, 0.9);
    // Ribs inside, above the deck.
    for (let x = -5.4; x <= 5.5; x += 0.9) { const t = tAt(x, 0.9); m.poly([0.72, 0.8, 0.9, 1].map((a) => { const p = plank(t, a, side); return [p[0], p[1] - side * 0.025, Math.max(p[2], DECK)]; }), TONE.mid, 1.1); }
    // Oar ports, then the shields that hang over them.
    for (let i = 0; i < 13; i++) {
      const x = -4.95 + i * 0.825, t = tAt(x, 0.9), p = plank(t, 0.93, side), n = unit([0, side * 0.97, 0.24]);
      disc(m, [p[0], p[1] + side * (0.07 + (i % 2) * 0.035), p[2] + 0.07], n, 0.45, i % 2 ? MAT.paper : MAT.crew, i % 2 === 1);
    }
    // Shrouds.
    for (const x of [-0.5, -1.25, -2.0]) { const t = tAt(x, 1); m.seg(plank(t, 1, side), [YARD.x, 0, MASTHEAD - 0.45], TONE.mid, 1); }
    // Sea chests the crew sit on, and the crew at rest between spells at the oars.
    for (let i = 0; i < 9; i++) {
      const x = -4.35 + i * 1.02; if (Math.abs(x - YARD.x) < 0.5) continue;
      const y = side * Math.min(0.78, inner(tAt(x, 0.7)) - 0.24);
      m.box(x - 0.2, y - 0.15, DECK, x + 0.2, y + 0.15, DECK + 0.26, MAT.deck, TONE.mid, 0.8);
      if ((i + (side > 0 ? 1 : 0)) % 2 === 0) { m.ball([x, y, DECK + 0.56], [0.19, 0.23, 0.35], MAT.foil, { steps: 7 }); m.ball([x + 0.03, y - side * 0.02, DECK + 0.98], [0.135, 0.135, 0.15], MAT.paper, { steps: 7 }); }
    }
    // Oars stowed along the middle.
    for (const k of [0, 1, 2, 3]) m.tube([-2.9 - k * 0.12, side * (0.12 + k * 0.1), DECK + 0.1 + (k % 2) * 0.07], [4.0 - k * 0.15, side * (0.1 + k * 0.08), DECK + 0.1 + (k % 2) * 0.07], 0.035, 0.035, MAT.spar, 6);
  }
  // Deck boards.
  const along = ts.filter((t) => Math.abs(plank(t, 0.7, 1)[0]) < 6.4);
  m.grid(along.map((t) => [-1, -0.5, 0, 0.5, 1].map((k) => [plank(t, 0.7, 1)[0], k * inner(t), DECK])), MAT.deck, { out: 0, flip: -1 });
  for (let x = -6; x <= 6.01; x += 0.45) { const w = inner(tAt(x, 0.7)); m.seg([x, -w, DECK + 0.008], [x, w, DECK + 0.008], TONE.faint, 0.7); }

  // Dragon head and tail, carved on posts that carry on the curve of the hull.
  const bow = plank(1, 1, 1), stern = plank(-1, 1, 1);
  m.poly(Array.from({ length: 9 }, (_, j) => { const p = plank(1, j / 8, 1); return [p[0] + 0.02, 0, p[2]]; }), TONE.hi, 1.5);
  m.poly(Array.from({ length: 9 }, (_, j) => { const p = plank(-1, j / 8, 1); return [p[0] - 0.02, 0, p[2]]; }), TONE.hi, 1.5);
  const neck = [[bow[0] - 0.1, 0, bow[2] - 0.45], [bow[0] + 0.05, 0, bow[2] + 0.1], [bow[0] + 0.2, 0, bow[2] + 0.6], [bow[0] + 0.2, 0, bow[2] + 1.1], [bow[0] + 0.12, 0, bow[2] + 1.5], [bow[0] + 0.3, 0, bow[2] + 1.78]];
  carving(m, neck, [0.17, 0.165, 0.155, 0.145, 0.15, 0.16], MAT.paper);
  const h = neck[5];
  m.tube([h[0] - 0.02, 0, h[2] + 0.04], [h[0] + 0.62, 0, h[2] - 0.02], 0.17, 0.075, MAT.paper, 9);       // snout
  m.tube([h[0], 0, h[2] - 0.12], [h[0] + 0.46, 0, h[2] - 0.22], 0.1, 0.045, MAT.paper, 8);                // jaw
  for (const side of [-1, 1]) {
    m.tube([h[0] - 0.02, side * 0.09, h[2] + 0.12], [h[0] - 0.34, side * 0.16, h[2] + 0.42], 0.055, 0.012, MAT.paper, 6); // horns
    m.ball([h[0] + 0.14, side * 0.14, h[2] + 0.1], [0.045, 0.045, 0.045], MAT.dark, { steps: 5 });
  }
  for (let k = 1; k < 5; k++) m.ring([neck[k][0], 0, neck[k][2]], 0.16, "z", TONE.mid, 0.8, 14);
  const s0 = stern, tail = [[s0[0] + 0.1, 0, s0[2] - 0.45], [s0[0] - 0.06, 0, s0[2] + 0.15]];
  for (let k = 0; k <= 11; k++) { const a = -0.1 + k * 0.52, r = 0.46 * (1 - k / 15); tail.push([s0[0] + 0.2 - Math.cos(a) * r * 0.95 + 0.14, 0, s0[2] + 0.95 + Math.sin(a) * r]); }
  carving(m, tail, tail.map((_, k) => 0.16 - k * 0.0088), MAT.paper);

  // Mast, mast-fish and standing rigging.
  m.box(-0.35, -0.2, DECK, 1.25, 0.2, DECK + 0.2, MAT.spar, TONE.mid, 0.9);
  m.tube([YARD.x - 0.08, 0, DECK], [YARD.x - 0.08, 0, MASTHEAD], 0.13, 0.075, MAT.spar, 12);
  m.ball([YARD.x - 0.08, 0, MASTHEAD], [0.1, 0.1, 0.1], MAT.spar, { steps: 6 });
  m.seg([bow[0] - 0.25, 0, bow[2] - 0.1], [YARD.x, 0, MASTHEAD - 0.25], TONE.mid, 1);
  m.seg([stern[0] + 0.3, 0, stern[2] - 0.1], [YARD.x - 0.1, 0, MASTHEAD - 0.25], TONE.mid, 1);
  return m;
}

export function longshipMoving(m, s, look) {
  m.clear();
  const b = s.brace, c = [-Math.sin(b), -Math.cos(b)], n = [Math.cos(b), -Math.sin(b)];
  const yx = YARD.x + 0.16 * Math.cos(b), yy = -0.16 * Math.sin(b);
  const on = (u, z, push = 0) => [yx + c[0] * u + n[0] * push, yy + c[1] * u + n[1] * push, z];
  // Yard, its lashings and lifts.
  m.tube(on(0, YARD.z), on(YARD.half, YARD.z), 0.095, 0.05, MAT.spar, 9); m.tube(on(0, YARD.z), on(-YARD.half, YARD.z), 0.095, 0.05, MAT.spar, 9);
  m.ring([YARD.x - 0.08, 0, YARD.z], 0.17, "z", TONE.hi, 1.2, 12);
  for (const k of [-1, 1]) m.seg([YARD.x, 0, MASTHEAD - 0.1], on(k * 3.3, YARD.z + 0.08), TONE.lo, 0.8);

  // Striped wool sail. When it is full it bellies away from the wind; when it is slack it shakes.
  const rows = 16, cols = 18, grid = [], reef = 1 - s.power, top = YARD.z - 0.1, drop = 6.25 * (1 - 0.35 * reef), t = look.t;
  for (let i = 0; i <= rows; i++) {
    const v = i / rows, row = [];
    for (let j = 0; j <= cols; j++) {
      const u = j / cols * 2 - 1, wide = mix(3.72, 3.55, v);
      const round = (1 - u * u) * Math.sin(Math.PI * Math.min(1, v * 0.82 + 0.02)) ** 0.8;
      const foot = v * v * 0.35;
      const shake = look.flap * v * (0.34 * Math.sin(u * 5.5 - t * 9 + v * 3) + 0.18 * Math.sin(u * 11 + t * 15 - v * 5));
      const push = s.fill * (1.15 * round + foot) * (1 - 0.55 * look.flap) + shake;
      row.push(on(u * wide * (1 - 0.05 * round), top - v * drop + 0.3 * v * v * (u * u) + look.flap * 0.12 * v * Math.sin(t * 7 + u * 4), push));
    }
    grid.push(row);
  }
  const strip = 3;
  for (let j = 0; j < cols; j += strip) m.grid(grid.map((r) => r.slice(j, j + strip + 1)), (j / strip) % 2 ? MAT.kite : MAT.sail, { out: 0 });
  for (let j = strip; j < cols; j += strip) m.poly(grid.map((r) => r[j]), TONE.mid, 0.9);
  for (const i of [5, 8, 11]) { m.poly(grid[i], TONE.faint, 0.8); }
  m.poly(grid[0], TONE.sail, 1.2); m.poly(grid[rows], TONE.sail, 1.7); m.poly(grid.map((r) => r[0]), TONE.sail, 1.6); m.poly(grid.map((r) => r[cols]), TONE.sail, 1.6);
  for (let k = 0; k < 12; k++) { const u = -0.94 + k * 0.171; m.seg(on(u * 3.72, top + 0.02), on(u * 3.72, YARD.z + 0.1), TONE.mid, 0.9); }

  // Ropes: braces from the yardarms, sheets from the corners, and a pole that holds the windward edge forward.
  const aft = (y) => [-5.9, y, 0.95], clews = [grid[rows][0], grid[rows][cols]];
  for (const k of [-1, 1]) { const end = on(k * YARD.half, YARD.z); m.seg(end, aft(Math.sign(end[1] || k) * 0.75), TONE.lo, 0.8); }
  clews.forEach((p) => {
    const ahead = p[0] > YARD.x + 0.6 && Math.abs(b) > 0.6;
    if (ahead) { m.tube([0.5, -Math.sign(p[1]) * 0.2, 0.75], p, 0.06, 0.045, MAT.spar, 7); m.seg(p, [6.3, Math.sign(p[1]) * 0.3, 1.1], TONE.lo, 0.8); }
    else m.seg(p, [-4.2, Math.sign(p[1] || 1) * 1.05, 0.75], TONE.mid, 1);
  });

  // Steering oar on the starboard quarter, with its tiller and helmsman.
  const hx = -5.75, hy = 1.02, turn = s.rudder, dir = [Math.cos(turn), Math.sin(turn)];
  const blade = (w, x, z) => [hx + x + dir[0] * w, hy + 0.1 + dir[1] * w, z];
  m.tube([hx, hy + 0.1, 1.5], [hx - 0.22, hy + 0.16, -0.5], 0.07, 0.06, MAT.foil, 8);
  const L = [[-0.16, -0.08, 0.35], [-0.3, -0.16, -0.4], [-0.34, -0.22, -1.1], [-0.1, -0.24, -1.25]], R = [[0.1, -0.05, 0.35], [0.14, -0.12, -0.4], [0.12, -0.2, -1.15], [-0.08, -0.22, -1.25]];
  for (let i = 0; i + 1 < L.length; i++) m.quad(blade(...L[i]), blade(...R[i]), blade(...R[i + 1]), blade(...L[i + 1]), MAT.foil);
  m.poly([...L.map((q) => blade(...q)), ...R.slice().reverse().map((q) => blade(...q))], TONE.hi, 1.3, true);
  m.seg([hx, hy + 0.1, 1.42], [hx + 0.75, hy - 0.62 + turn * 0.4, 1.36], TONE.hi, 1.6);
  const p = [-5.0, 0.12, DECK + 0.78];
  m.ball([p[0], p[1], p[2] + 0.2], [0.19, 0.24, 0.4], MAT.foil, { steps: 7 }); m.ball([p[0] + 0.03, p[1], p[2] + 0.74], [0.135, 0.135, 0.15], MAT.paper, { steps: 7 });
  for (const dy of [-0.1, 0.1]) m.tube([p[0], p[1] + dy, p[2]], [p[0], p[1] + dy, DECK], 0.085, 0.06, MAT.foil, 6);

  // Gilded weather vane at the masthead, streaming with the wind the ship feels.
  const awa = s.forces ? s.forces.awa : 0, vx = -Math.cos(awa), vy = -Math.sin(awa), x0 = YARD.x - 0.08, z = MASTHEAD + 0.1;
  m.seg([x0, 0, MASTHEAD], [x0, 0, z + 0.5], TONE.mid, 1.1);
  const flag = [[x0, 0, z + 0.45], [x0 + vx * 0.75, vy * 0.75, z + 0.5], [x0 + vx * 0.5, vy * 0.5, z + 0.12], [x0, 0, z + 0.05]];
  m.quad(...flag, MAT.spar); m.poly(flag, TONE.hi, 1.1, true);
  return m;
}
