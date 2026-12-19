// node check.mjs  ->  proves the moving parts. Over a whole step pitch, going up and going down:
//  1. no two parts that share a layer across the machine ever overlap, and
//  2. wherever two parts overlap on the page, the one nearer the viewer is painted later.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as MODEL from "./model.mjs";
import { makeParts } from "./parts.mjs";
import { makeScene } from "./scene.mjs";
import { views } from "./figures.mjs";
const HERE = dirname(fileURLToPath(import.meta.url)), KIT = join(HERE, "..", "..", "..", "anatomy", "kit"), load = (f) => import(pathToFileURL(join(KIT, f)).href);
const k = await load("iso-kit.mjs"), G = await load("lathe.mjs"), VIEW = views(k, MODEL), { M, ENDS, RISE, SPAN } = MODEL, TAU = Math.PI * 2;
const T = makeParts(k, G, VIEW.P1, MODEL), C = makeScene(k, G, VIEW.P1, MODEL, T), T2 = makeParts(k, G, VIEW.P2, MODEL), { Y, W } = T;

// ---- convex outlines in the side view: how far apart they are (below 0 they overlap), and the direction that separates them best
function apartBy(p, q) {
  let best = -1e9, dir = [0, 0];
  for (const [a, b, sign] of [[p, q, 1], [q, p, -1]]) {
    const cx = a.reduce((s, v) => s + v[0], 0) / a.length, cz = a.reduce((s, v) => s + v[1], 0) / a.length;
    for (let i = 0; i < a.length; i++) {
      const [x0, z0] = a[i], [x1, z1] = a[(i + 1) % a.length], l = Math.hypot(x1 - x0, z1 - z0); if (l < 1e-6) continue;
      let nx = (z1 - z0) / l, nz = (x0 - x1) / l; if (nx * (x0 - cx) + nz * (z0 - cz) < 0) { nx = -nx; nz = -nz; }
      let g = 1e9; for (const [x, z] of b) g = Math.min(g, nx * (x - x0) + nz * (z - z0));
      if (g > best) { best = g; dir = [nx * sign, nz * sign]; }                // points from p to q
    }
  }
  return { gap: best, dir };
}
const hull = (pts) => G.hullOf(pts), circle = ([x, z], r, n = 28) => Array.from({ length: n }, (_, i) => [x + r * Math.cos((i * TAU) / n), z + r * Math.sin((i * TAU) / n)]);
// a track or any bent strip, cut into short convex pieces
const pieces = (poly) => { const n = poly.length / 2, out = []; for (let i = 0; i < n - 1; i++) out.push([poly[i], poly[i + 1], poly[2 * n - 2 - i], poly[2 * n - 1 - i]]); return out; };
const part = (name, poly, y, paint, own = name) => ({ name, poly, y, paint, own });
const shadow = (t, p) => (p.shadow ??= hull([...p.poly.map(([x, z]) => t.at(x, p.y[0], z)), ...p.poly.map(([x, z]) => t.at(x, p.y[1], z))]));
const onPage = (t, a, b) => apartBy(shadow(t, a), shadow(t, b)).gap < -0.4;      // overlap by more than 0.2 px on the page
// > 0 when b is in front of a, < 0 when it is behind, 0 when it makes no difference
function nearer(t, a, b) {
  if (b.y[0] >= a.y[1] - 0.01) return 1; if (a.y[0] >= b.y[1] - 0.01) return -1;
  const { dir } = apartBy(a.poly, b.poly), s = dir[0] * t.V[0] + dir[1] * t.V[2]; return Math.abs(s) < 0.02 ? 0 : s;
}

// ---- everything at one moment. `paint` is the place in the painting order.
const rails = (list, y, paint, name) => list.flatMap((p, i) => pieces(p).map((q) => part(`${name}`, q, y, paint + i * 0.01, name)));
const FIXED = [
  ...rails(T.RAILS.trailBack, Y.trail, 40, "trailer track"), ...rails(T.RAILS.trailFront, Y.trail, 42, "trailer track"), ...rails(T.RAILS.chain, Y.wheel, 60, "chain track"),
  ...C.nearArms().map((a) => part("track arm", a.poly, a.y, 39)),
  ...["low", "high"].flatMap((e) => [part("shaft", circle(ENDS[e], 62), [-380, 350], 20, "shaft " + e), part("shaft cap", circle(ENDS[e], 78), e === "low" ? [378, 400] : [378, 430], 70, "shaft " + e)]),
  part("top shaft end", circle(ENDS.high, 60), [430, 506], 81, "shaft high"),
  part("gearbox", (([x0, x1, z0, z1]) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]])(C.DRIVE.box), [-150, 150], 21, "drive"),
  part("output shaft", circle(T.GB, 34), [150, 480], 21, "drive"),
  ...C.driveShapes().map(([n, poly, y]) => part(n, poly, y, 21, "drive")),
  ...C.POSTS.map((x) => part("near post", C.postPoly(x), Y.post, 75)),
  ...["low", "high"].flatMap((e) => C.floorPolys(e).map((q) => part("floor plate", q, [-298, W], 90, "floor " + e))),
  ...pieces(T.band(T.PIT, -50, 34)).map((q) => part("bottom beam", q, [434, 500], 74, "bottom beam")),
  ...pieces(T.band(T.PIT, -50, 0)).map((q) => part("pit floor", q, [-560, 434], 1, "pit floor")),
  ...pieces(T.band(T.DECK, -170, 0)).map((q) => part("far deck", q, [-566, -305], 9, "far deck")),
  ...pieces(T.strip(T.UNDER.filter(([x, z]) => z < T.deckAt(x) - 172), -14, 20)).map((q) => part("handrail", q, [-505, -425], 5, "handrail")),
  ...T.ROLLERS.flatMap(([a, b]) => [part("lower roller", circle(a, T.GRIP.r), [-503, -427], 4), part("upper roller", circle(b, T.GRIP.r), [-503, -427], 6)]),
];
const link = ([x0, z0], [x1, z1], w) => { const l = Math.hypot(x1 - x0, z1 - z0), n = [(-(z1 - z0) / l) * w, ((x1 - x0) / l) * w]; return [[x0 + n[0], z0 + n[1]], [x0 - n[0], z0 - n[1]], [x1 - n[0], z1 - n[1]], [x1 + n[0], z1 + n[1]]]; };
function moving(travel) {
  const out = [], steps = [];
  for (let i = 0; i < M.steps; i++) {
    const s = MODEL.wrap(travel + i * M.pitch), p = MODEL.step(s), q = MODEL.trail(p); steps.push({ i, r: T.rank(s) });
    out.push(part("step", T.outlineOf(s), [-W, W], 0, "step" + i), part("chain wheel", circle([p.x, p.z], M.chainR), Y.wheel, 61, "wheel" + i), part("trailing wheel", circle(q, M.trailR), Y.trail, 41, "wheel" + i));
    const t = MODEL.trail(p); worst.bar = Math.max(worst.bar, Math.abs(Math.hypot(t[0] - p.x, t[1] - p.z) - MODEL.BAR));
  }
  steps.sort((a, b) => a.r.key - b.r.key); let a = 0, b = 0; for (const { i, r } of steps) out[i * 3].paint = r.front ? 30 + 0.01 * b++ : 10 + 0.01 * a++;
  const pins = T.chainPins(travel); pins.forEach((p, i) => out.push(part("chain link", link(p, pins[(i + 1) % pins.length], 26), Y.chain, 50, "chain")));
  T.driven(travel).pins.forEach((p, i, l) => out.push(part("drive chain", link(p, l[(i + 1) % l.length], 17), Y.drive, 82, "chain")));
  for (let i = -3; i < 17; i++) { const r = MODEL.rider(travel + i * M.pitch, 1); if (r.shown > 0) out.push(part("rider", [[r.x - 174, r.z + 400], [r.x - 90, r.z], [r.x + 90, r.z], [r.x + 174, r.z + 400], [r.x + 174, r.z + 1780], [r.x - 174, r.z + 1780]], [-262, 262], 100 + 0.01 * (20 - i), "rider" + i)); }
  return out;
}
const worst = { bar: 0 }, close = new Map(), wrong = new Map(); let moments = 0, pairs = 0, drawn = 0;
const note = (map, key, g, at) => { const o = map.get(key); if (!o || g < o.g) map.set(key, { g, at, n: (o?.n ?? 0) + 1 }); else o.n++; };
const size = (p) => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, z] of p.poly) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); } return [a, b, c, d]; };
for (const dir of [1, -1]) for (let j = 0; j <= 81; j++) {
  const travel = dir * j * 5, all = [...moving(travel), ...FIXED], n = all.length, fixedFrom = n - FIXED.length; moments++;
  for (const p of all) p.box ??= size(p);
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
    if (a >= fixedFrom && moments > 1) break;
    const A = all[a], B = all[b]; if (A.own === B.own) continue;
    const key = [A.name, B.name].sort().join(" / "), share = A.y[0] < B.y[1] - 0.01 && B.y[0] < A.y[1] - 0.01;
    if (share && A.box[0] < B.box[1] + 60 && B.box[0] < A.box[1] + 60 && A.box[2] < B.box[3] + 60 && B.box[2] < A.box[3] + 60) { pairs++; note(close, key, apartBy(A.poly, B.poly).gap, travel); }
    if (!onPage(T, A, B)) continue; drawn++;
    const f = nearer(T, A, B); if (f !== 0 && A.paint !== B.paint && f > 0 !== B.paint > A.paint) note(wrong, `${A.name} / ${B.name}`, apartBy(shadow(T, A), shadow(T, B)).gap, travel);
  }
}
console.log(`Fig 1: ${moments} moments over one step pitch, up and down · ${pairs} pairs close together in one layer · ${drawn} pairs overlapping on the page`);
console.log("closest parts that share a layer, in mm (below 0 they would overlap; wheels rest on their tracks at 0):");
for (const [name, w] of [...close].sort((a, b) => a[1].g - b[1].g).slice(0, 12)) console.log("  ", name.padEnd(34), w.g.toFixed(1));
const through = [...close].filter(([, w]) => w.g < -0.6); console.log("passing through each other:", through.length);
console.log("painted in the wrong order:", wrong.size); for (const [name, w] of wrong) console.log("  ", name, `${w.n} times, ${(-w.g).toFixed(1)} px deep at ${w.at} mm`);
console.log("wheel spacing error:", worst.bar.toExponential(1), "mm");

// ---- wheels stay on their tracks, and the loop closes
let off = 0; const edges = [...T.RAILS.trailBack, ...T.RAILS.trailFront].flatMap((p) => p.map((a, i) => [a, p[(i + 1) % p.length]])), reach = ([x, z], [[a, b], [c, d]]) => { const l = (c - a) ** 2 + (d - b) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (d - b)) / l)); return Math.hypot(x - a - t * (c - a), z - b - t * (d - b)); };
for (let s = 0; s < MODEL.LOOP; s += 7) { const q = MODEL.trail(MODEL.step(s)); off = Math.max(off, Math.abs(Math.min(...edges.map((e) => reach(q, e))) - M.trailR)); }
let jump = 0; for (let s = 0; s < MODEL.LOOP; s += 1) { const a = MODEL.step(s), b = MODEL.step(s + 1); let d = Math.abs(a.tilt - b.tilt); d = Math.min(d, TAU - d); jump = Math.max(jump, Math.hypot(a.x - b.x, a.z - b.z), d * MODEL.BAR); }
console.log(`trailing wheels: never more than ${off.toFixed(1)} mm off their track · furthest a step jumps in 1 mm of travel: ${jump.toFixed(2)} mm`);

// ---- Fig 2: the same steps, painted from the top of the slope down
const bad = new Map(); let seen = 0;
for (let j = 0; j <= 81; j++) {
  const list = []; for (let i = 0; i < 7; i++) { const s = j * 5 + i * M.pitch + 60, p = MODEL.step(s); list.push(part("step", T2.outlineOf(s), [-W, W], 10 - i, "s" + i), part("chain wheel", circle([p.x, p.z], M.chainR), Y.wheel, 61, "w" + i), part("trailing wheel", circle(MODEL.trail(p), M.trailR), Y.trail, 41, "w" + i)); }
  const all = [...list, ...FIXED.filter((p) => /track$/.test(p.name))];
  for (let a = 0; a < list.length; a++) for (let b = a + 1; b < all.length; b++) { const A = { ...all[a], shadow: null }, B = { ...all[b], shadow: null }; if (A.own === B.own || !onPage(T2, A, B)) continue; seen++; const f = nearer(T2, A, B); if (f !== 0 && A.paint !== B.paint && f > 0 !== B.paint > A.paint) note(bad, `${A.name} / ${B.name}`, 0, j); }
}
console.log(`Fig 2: ${seen} pairs overlapping on the page · painted in the wrong order: ${bad.size}`); for (const [n, w] of bad) console.log("  ", n, w.n);
const failed = through.length + wrong.size + bad.size; console.log(failed ? "check failed" : "check passed"); process.exit(failed ? 1 : 0);
