// Proves the figure over its whole motion, from solids written independently of the drawing code:
//   1. the key profile lifts every pin as the model says, and the numbers on the page hold
//   2. no moving part sinks into another, in any pose
//   3. painter's order: rays are cast at the solids across the card, and what each ray meets first has to be what the
//      SVG shows at that point. The SVG is read back and its fills and clips are tested path by path.
// Run: node check.mjs            (add --quick for fewer poses)
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as M from "./model.mjs";
import { makeLock } from "./parts.mjs";
import { makeFrame, BASE, FLOOR } from "./frame.mjs";
import { makeScene, makeSlice, keyPose, SLICE } from "./scene.mjs";
const HERE = dirname(fileURLToPath(import.meta.url)), KIT = join(HERE, "..", "..", "..", "anatomy", "kit"), load = (f) => import(pathToFileURL(join(KIT, f)).href);
const k = await load("iso-kit.mjs"), G = await load("lathe.mjs"), page = readFileSync(join(HERE, "..", "index.html"), "utf8");
const P = JSON.parse(page.match(/const P1 = (\{.*?\}), PS/)[1]), PS = JSON.parse(page.match(/, PS = (\[.*?\]);/)[1]);
const T = makeLock(k, G, P, M), F = makeFrame(k, G, P, T, M), S = makeScene(T, F, M), { R, BLADE, BOLT, CRANK, FACE, STRIKE, PINS } = M, RAD = Math.PI / 180, quick = process.argv.includes("--quick");
let failed = 0; const report = (name, n, extra = "") => { console.log(`${name}: ${n}${extra}`); if (n) failed++; };

// ------------------------------------------------------------------ solids as signed distances (negative inside)
const { max, min, hypot, abs, sin, cos, sqrt } = Math;
const slab3 = (b) => (x, y, z) => { const a = max(b[0] - x, x - b[1]), c = max(b[2] - y, y - b[3]), d = max(b[4] - z, z - b[5]); return max(a, c, d) > 0 ? hypot(max(a, 0), max(c, 0), max(d, 0)) : max(a, c, d); };
function polygon(pts) {                                            // signed distance to a closed outline
  const n = pts.length, E = pts.map((p, i) => { const q = pts[(i + 1) % n]; return [p[0], p[1], q[0] - p[0], q[1] - p[1], (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2]; }).filter((e) => e[4] > 1e-12);
  return (x, y) => { let d = 1e18, inside = false; for (const [a, b, u, v, l] of E) { const t = max(0, min(1, ((x - a) * u + (y - b) * v) / l)), dx = x - a - u * t, dy = y - b - v * t; d = min(d, dx * dx + dy * dy); if (b > y !== b + v > y && x < a + (u * (y - b)) / v) inside = !inside; } return inside ? -sqrt(d) : sqrt(d); };
}
const both = (a, b) => (max(a, b) > 0 ? hypot(max(a, 0), max(b, 0)) : max(a, b));
// a part is { name, d(x, y, z), box }
const part = (name, d, box) => ({ name, d, box });
const revolve = (prof) => { const out = [[0, 0], [prof[0][0], 0], ...prof, [prof[prof.length - 1][0], 0]].slice(1), half = polygon([...out, ...out.slice().reverse().map(([s, r]) => [s, -r])]); return (s, r) => half(s, r); };
const turnBy = (deg) => { const s = sin(deg * RAD), c = cos(deg * RAD); return (y, z) => [y * c + z * s, -y * s + z * c]; };    // world (y, z) to the plug's own (out of the cut, up)
// fixed parts
const euro = polygon(T.whole), strikePlate = (zLo, zHi) => { const a = BOLT.x0 - 3.2, b = BOLT.x1 + 3.2, r = 1.4; return (x, z) => { const u = abs(x - (a + b) / 2) - (b - a) / 2 + r, v = abs(z - (zLo + zHi) / 2) - (zHi - zLo) / 2 + r; return hypot(max(u, 0), max(v, 0)) + min(max(u, v), 0) - r; }; };
const windowed = (name, { y0, y1 }, zLo, zHi) => { const out = strikePlate(zLo, zHi), g = 0.12, w = [BOLT.x0 - g, BOLT.x1 + g, BOLT.z0 - g, BOLT.z1 + g]; return part(name, (x, y, z) => max(both(out(x, z), max(y0 - y, y - y1)), -max(w[0] - x, x - w[1], w[2] - z, z - w[3])), [BOLT.x0 - 3.2, BOLT.x1 + 3.2, y0, y1, zLo, zHi]); };
const B = BOLT, web = polygon([...T.arc(0, 0, R.shell, 270, 215, 12), [-7.6, FLOOR + 2.2], [0, FLOOR + 2.2]]);
const boxes = (name, ...l) => l.map((b) => part(name, slab3(b), b)), post = (y) => { const x = (B.x0 + B.x1) / 2; return part("case", (px, py, z) => { const r = hypot(px - x, py - y); return min(both(r - 3.2, max(FLOOR - z, z - FLOOR - 1)), both(r - 2, max(FLOOR - z, z - (B.z0 - 1.4)))); }, [x - 3.2, x + 3.2, y - 3.2, y + 3.2, FLOOR, B.z0 - 1.4]); };
const rr = (p) => (x, y) => { const r = p.r, u = abs(x - p.x - p.w / 2) - p.w / 2 + r, v = abs(y - p.y - p.d / 2) - p.d / 2 + r; return hypot(max(u, 0), max(v, 0)) + min(max(u, v), 0) - r; };
const slabOn = (name, p, z0, z1) => { const f = rr(p); return part(name, (x, y, z) => both(f(x, y), max(z0 - z, z - z1)), [p.x, p.x + p.w, p.y, p.y + p.d, z0, z1]); };
const K = F.RACK, cheeks = [[12.35, 13.85], [16.15, 18.85], [21.15, 22.65]];
const fixed = [
  slabOn("base", BASE, FLOOR - 3.4, FLOOR), slabOn("stand", { x: -15.6, y: -9.5, w: 31, d: 17, r: 1.4 }, FLOOR, FLOOR + 2.2),
  ...[[-14.4, -9.4], [6.4, 11.4]].map(([a, b]) => part("stand", (x, y, z) => both(web(y, z), max(a - x, x - b)), [a, b, -7.6, 0, FLOOR + 2.2, -R.shell + 4])),
  part("shell", (x, y, z) => both(euro(y, z), max(R.back - x, x - R.cut)), [R.back, R.cut, -8.5, 8.5, -8.5, R.top]),
  part("shell", (x, y, z) => { let d = max(euro(y, z), y, R.cut - x, x - R.face, R.plug - hypot(y, z)); if (z > 0) for (const c of PINS) d = max(d, -max(hypot(x - c, y) - R.hole, z - R.cap)); return d; }, [R.cut, R.face, -8.5, 0, -8.5, R.top]),
  ...boxes("case", [B.x0 - 1.7, B.x0 - 0.3, -15, FACE.y0, B.z0 - 1.4, B.z1 + 1.6], [B.x0 - 0.3, B.x1, -15, -13.6, B.z0 - 1.4, B.z1 + 1.6], [B.x0 - 0.3, B.x1, -13.6, FACE.y0, B.z0 - 1.4, B.z0 - 0.05]), post(-10), post(3),
  windowed("faceplate", FACE, -4, 19.5), windowed("strike", STRIKE, -6, 21), ...boxes("jamb", [B.x0 - 4, B.x1 + 4, STRIKE.y0 - 1.5, STRIKE.y1 + 3.5, FLOOR, -6]),
  ...boxes("rack", [K.x0, K.x1, 12.35, 22.65, FLOOR, K.floor], ...cheeks.map(([a, b]) => [K.x0, K.x1, a, b, K.floor, K.top])),
  part("tail", (x, y, z) => { const r = hypot(y, z); return min(both(r - 2, max(B.x1 + 4 - x, x - R.back + 1.2)), both(r - 7.4, max(R.back - 1.2 - x, x - R.back))); }, [B.x1 + 4, R.back, -7.4, 7.4, -7.4, 7.4]),
];
const holeProf = (s) => (s < 0 ? 0 : min(R.hole, 0.6 + s));        // the pin hole in the plug, coned at the bottom like the pin
function plugPart(deg, x0 = R.cut, x1 = R.face, nose = true, pins = PINS) {
  const own = turnBy(deg), end = nose ? R.face + R.nose : x1;
  return part("plug", (x, y, z) => {
    const [n, u] = own(y, z), r = hypot(y, z); let d = min(max(x0 - x, x - x1, r - R.plug), nose ? max(x1 - x, x - end, r - R.flange) : 1e9);
    d = max(d, n, -max(-R.slot - n, R.slotLo - u, u - R.slotHi, (nose ? R.slotEnd : -1e9) - x));
    for (const c of pins) { const s = u - (BLADE.lo + R.low) + 0.02; d = max(d, -max((hypot(x - c, n) - holeProf(s)) * 0.7, -s)); }
    return d;
  }, [x0, end, -R.flange, R.flange, -R.flange, R.flange]);
}
const pinPart = (name, prof, x, from, deg, lean = 0) => { const f = revolve(prof), own = turnBy(deg), len = prof[prof.length - 1][0]; return part(name, (px, y, z) => { const [n, u] = own(y, z); return f(u - from, hypot(px - x, n - lean)); }, [x - R.pin, x + R.pin, ...(deg < 3 ? [-2, 2, from - 0.5, from + len + 0.5] : [-R.plug, 2.2, -R.plug, R.plug])]); };
const bow = {}; for (const n of ["right", "wrong"]) bow[n] = { out: polygon(T.keyOutline(M.PROFILE[n], BLADE.tip, 99, T.HEADS[n])), hole: polygon(T.HEADS[n].hole) };
const keyPart = (name, pose) => { const { out, hole } = bow[name], own = turnBy(pose.deg); return part(`key-${name}`, (x, y, z) => { const [n, u] = own(y - pose.dy, z - pose.dz), q = x - pose.dx; return both(max(out(q, u), -hole(q, u)), abs(n) - BLADE.half); }, [pose.dx - 11, pose.dx + 36.5, ...(pose.deg ? [-11, 11, -11, 11] : [pose.dy - 1, pose.dy + 1, pose.dz - 11, pose.dz + 10])]); };
function movers(s) {
  const list = S.stacksOf(s), lean = (R.plug * sin(s.deg * RAD)) / 2, yc = M.boltAt(s.deg), up = (45 - s.deg) * RAD, c = [CRANK.r * sin(up), CRANK.r * cos(up)], arm = G.hullOf(G.stadium(3.5, 2.3, CRANK.r, 60)), armD = polygon(arm), out = [plugPart(s.deg)];
  list.forEach((p, i) => { const bent = s.deg < 3 ? lean : 0; out.push(pinPart(`keypin${i}`, T.KEYPIN(M.keyPin[i]), p.x, p.tip, s.deg, p.off > 0.06 ? bent : 0), pinPart(`driver${i}`, T.DRIVER, p.x, p.split, 0, p.off < -0.06 ? -bent : 0)); });
  for (const n of ["right", "wrong"]) out.push(keyPart(n, keyPose(M, n, s.out, s.way[n], s.name === n ? s.deg : 0)));
  const block = slab3([B.x0, B.x1, yc + B.tail, yc + B.tip, B.z0, B.z1]);
  out.push(part("bolt", (x, y, z) => max(block(x, y, z), -max(abs(y - yc) - 1.45, 4.4 - z, z - 10.2, B.x1 - 5 - x)), [B.x0, B.x1, yc + B.tail, yc + B.tip, B.z0, B.z1]));
  out.push(part("pin", (x, y, z) => both(hypot(y - c[0], z - c[1]) - CRANK.pin, max(B.x1 - 4 - x, x - B.x1 - 2)), [B.x1 - 4, B.x1 + 2, c[0] - 1.2, c[0] + 1.2, c[1] - 1.2, c[1] + 1.2]));
  out.push(part("crank", (x, y, z) => both(armD(y * sin(up) + z * cos(up), -y * cos(up) + z * sin(up)), max(B.x1 + 2 - x, x - B.x1 - 4)), [B.x1 + 2, B.x1 + 4, -11, 11, -4, 11]));
  return out;
}

// ------------------------------------------------------------------ every pose: key travel, turning, jamming, swapping
const poses = [], span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n), away = (n) => ({ right: n === "right" ? 0 : 1, wrong: n === "wrong" ? 0 : 1 }), f = quick ? 4 : 1;
for (const name of ["right", "wrong"]) {
  for (const out of span(M.OUT, 0, 60 / f)) poses.push({ name, out, deg: 0, way: away(name), tag: `${name} key ${out.toFixed(1)} mm out` });
  for (const deg of name === "right" ? span(0, M.TURN, 45 / f) : span(0, M.PLAY, 4)) poses.push({ name, out: 0, deg, way: away(name), tag: `${name} key turned ${deg.toFixed(1)}°` });
  for (const w of span(0, 1, 40 / f)) poses.push({ name, out: M.OUT, deg: 0, way: { ...away(name), [name]: w }, tag: `${name} key ${(w * 100).toFixed(0)}% of the way to the rack` });
}

// 1 ---------------------------------------------------------------- the model
const at = (n) => M.stacks(n, 0).map((s) => s.ok), all = (l) => l.filter(Boolean).length;
console.log(`right key lines up ${all(at("right"))} of 5, wrong key ${all(at("wrong"))} of 5, no key ${all(M.stacks(null, 0).map((s) => s.ok))} of 5; play ${M.PLAY.toFixed(2)}°, bolt moves ${M.THROW.toFixed(1)} mm`);
report("model problems", (all(at("right")) !== 5) + (all(at("wrong")) !== 3) + (all(M.stacks(null, 0).map((s) => s.ok)) !== 0));

// 2 ---------------------------------------------------------------- nothing passes through anything
const FINE = 0.4, TOL = 0.03, joined = new Set(["crank|pin", "crank|tail"]), worst = new Map(); let pairs = 0;
function depth(a, b) {                                             // how far two solids overlap: the deepest point they share
  const lo = [0, 2, 4].map((i) => max(a.box[i], b.box[i])), hi = [1, 3, 5].map((i) => min(a.box[i], b.box[i])); if (lo.some((v, i) => v > hi[i] + 1e-9)) return null;
  const n = lo.map((v, i) => max(1, min(40, Math.ceil((hi[i] - v) / FINE)))), g = (x, y, z) => max(a.d(x, y, z), b.d(x, y, z)), tops = [];
  for (let i = 0; i <= n[0]; i++) for (let j = 0; j <= n[1]; j++) for (let l = 0; l <= n[2]; l++) { const p = [lo[0] + ((hi[0] - lo[0]) * i) / n[0], lo[1] + ((hi[1] - lo[1]) * j) / n[1], lo[2] + ((hi[2] - lo[2]) * l) / n[2]], v = g(...p); if (v < 0.35) { tops.push([v, p]); if (tops.length > 60) { tops.sort((u, w) => u[0] - w[0]); tops.length = 8; } } }
  tops.sort((u, w) => u[0] - w[0]); let best = 1e9;
  for (let [v, p] of tops.slice(0, 8)) { for (let h = FINE; h > 0.004; h /= 2) for (let go = true, c = 0; go && c < 12; c++) { go = false; for (const d of [[h, 0, 0], [-h, 0, 0], [0, h, 0], [0, -h, 0], [0, 0, h], [0, 0, -h], [0, h, h], [0, -h, h], [0, h, -h], [0, -h, -h]]) { const q = [p[0] + d[0], p[1] + d[1], p[2] + d[2]], w = g(...q); if (w < v - 1e-6) { v = w; p = q; go = true; } } } best = min(best, v); }
  return best;
}
for (const s of poses) {
  const mv = movers(s), others = [...mv, ...fixed];
  mv.forEach((a, i) => others.forEach((b, j) => { if (j <= i || a.name === b.name) return; const key = [a.name, b.name].sort().join("|"); if (joined.has(key)) return; const d = depth(a, b); if (d === null || d === 1e9) return; pairs++; if (d < (worst.get(key)?.d ?? 1e9)) worst.set(key, { d, tag: s.tag }); }));
}
const through = [...worst].filter(([, w]) => w.d < -TOL);
console.log(`${poses.length} poses, ${pairs} close pairs measured. Nearest: ${[...worst].sort((a, b) => a[1].d - b[1].d).slice(0, 4).map(([n, w]) => `${n} ${(-w.d).toFixed(3)} mm`).join(", ")} (under ${TOL} is touching)`);
report("parts passing through each other", through.length); for (const [n, w] of through) console.log("  ", n, `${(-w.d).toFixed(2)} mm deep at ${w.tag}`);

// 3 ---------------------------------------------------------------- what is drawn is what is nearest
const parseD = (d) => { const rings = []; for (const m of d.matchAll(/([MLZ])\s*(-?[\d.]+)?[ ,]?(-?[\d.]+)?/g)) { if (m[1] === "M") rings.push([]); if (m[1] !== "Z") rings[rings.length - 1].push([+m[2], +m[3]]); } return rings.filter((r) => r.length > 2); };
const boundsOf = (rings) => { let b = [1e9, 1e9, -1e9, -1e9]; for (const r of rings) for (const [x, y] of r) b = [min(b[0], x), min(b[1], y), max(b[2], x), max(b[3], y)]; return b; };
const windOf = (rings, x, y, odd) => { let w = 0; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [x0, y0] = r[j], [x1, y1] = r[i]; if (y0 <= y !== y1 <= y && (x1 - x0) * (y - y0) / (y1 - y0) + x0 > x) w += odd ? 1 : y1 > y0 ? 1 : -1; } return odd ? w % 2 !== 0 : w !== 0; };
function readSvg(svg) {                                            // the fills in paint order, each with its part name and clips
  const stack = [{ name: null, clips: [] }], clips = {}, paint = []; let inClip = null;
  for (const m of svg.matchAll(/<(\/?)(\w+)([^>]*?)(\/?)>/g)) {
    const [, close, tag, rest, self] = m, attr = (n) => rest.match(new RegExp(`(?:^|\\s)${n}="([^"]*)"`))?.[1];
    if (tag === "clipPath") { if (close) inClip = null; else clips[(inClip = attr("id"))] = []; continue; }
    if (tag === "g") { if (close) stack.pop(); else { const t = stack[stack.length - 1], c = attr("clip-path")?.slice(5, -1); stack.push({ name: attr("data-n") ?? t.name, clips: c ? [...t.clips, c] : t.clips }); } continue; }
    if (tag !== "path" || close) continue;
    const cls = attr("class") ?? "", d = attr("d"); if (inClip) { const r = parseD(d); clips[inClip].push({ r, b: boundsOf(r) }); continue; }
    if (/iso-line|iso-halo|lk-rim|lk-wire/.test(cls) || !d) continue;
    const t = stack[stack.length - 1], r = parseD(d); if (r.length) paint.push({ name: cls === "lk-through" ? null : t.name, clips: t.clips.map((c) => clips[c]), r, b: boundsOf(r), odd: attr("fill-rule") === "evenodd", cls });
  }
  return paint;
}
const within = ({ r, b }, x, y, odd) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && windOf(r, x, y, odd);
const shownAt = (paint, x, y) => { for (let i = paint.length - 1; i >= 0; i--) { const p = paint[i]; if (within(p, x, y, p.odd) && p.clips.every((c) => c.some((q) => within(q, x, y)))) return p.name; } return null; };
function caster(Q) {                                               // what a ray through a point of the card meets first
  const V = G.viewOf(Q), cam = k.cameraOf(Q), right = [cam.sinA, -cam.cosA, 0], down = [cam.cosA * cam.sinE, cam.sinA * cam.sinE, -cam.cosE];
  return (parts, sx, sy) => {
    const a = (sx - Q.origin[0]) / cam.k, b = (sy - Q.origin[1]) / cam.k, o = [0, 1, 2].map((i) => right[i] * a + down[i] * b + V[i] * 150); let near = 1e9, name = null;
    for (const p of parts) {
      let t0 = 0, t1 = near; for (let i = 0; i < 3 && t0 <= t1; i++) { const u = (o[i] - p.box[2 * i] + 0.05) / V[i], w = (o[i] - p.box[2 * i + 1] - 0.05) / V[i]; t0 = max(t0, min(u, w)); t1 = min(t1, max(u, w)); }
      if (t0 > t1) continue;
      for (let t = t0, c = 0; t <= t1 && c < 400; c++) { const d = p.d(o[0] - V[0] * t, o[1] - V[1] * t, o[2] - V[2] * t); if (d < 0.002) { if (t < near - 0.02) { near = t; name = p.name; } break; } t += max(d * 0.9, 0.004); }
    }
    return name;
  };
}
// the feet under the plate are static kit parts drawn first, below everything, so they count as the base
function compare(label, svg, parts, Q, box, step, wrong) {
  const paint = readSvg(svg), cast = caster(Q); let n = 0;
  for (let y = box[1] + step / 2; y < box[3]; y += step) for (let x = box[0] + step / 2; x < box[2]; x += step) {
    const got = shownAt(paint, x, y), real = cast(parts, x, y); n++; if (got === real || (got === "base" && real === null)) continue;
    const e = 0.9; if ([[e, 0], [-e, 0], [0, e], [0, -e], [e, e], [-e, -e], [e, -e], [-e, e]].some(([u, v]) => cast(parts, x + u, y + v) !== real || shownAt(paint, x + u, y + v) !== got)) continue;   // within a pixel of an edge
    const key = `${got} drawn where ${real} is nearer`, w = wrong.get(key) ?? { n: 0, at: `${label} at ${x.toFixed(0)}, ${y.toFixed(0)}` }; w.n++; wrong.set(key, w);
  }
  return n;
}
const wrong = new Map(); let rays = 0;
poses.filter((_, i) => i % (quick ? 3 : 4) === 0).forEach((s, i) => { rays += compare(s.tag, S.whole(s), [...movers(s), ...fixed], P, [20 + (i % 3), 5 + (i % 4), 625, 450], quick ? 7 : 4, wrong); });
console.log(`Fig 1: ${rays} rays`); report("points drawn in the wrong order", wrong.size); for (const [n, w] of wrong) console.log("  ", n, `x${w.n}, first`, w.at);

// the three slices of Fig 2, the same two proofs
const wrong2 = new Map(); let rays2 = 0, deep2 = 0;
PS.forEach((Q, i) => {
  const T2 = makeLock(k, G, Q, M), F2 = makeFrame(k, G, Q, T2, M), s = makeSlice(T2, F2, M, SLICE.codes[i], SLICE.names[i], k), { x0, x1 } = SLICE, st = s.stack, foot = SLICE.foot, z = -17.5;
  const web2 = polygon([...T.arc(0, 0, R.shell, 270, 215, 12), [-7.6, z + 3], [0, z + 3]]), blade = polygon([[x0, BLADE.lo], [x1, BLADE.lo], [x1, BLADE.lo + M.heightAt(s.prof, x1)], ...s.prof.filter(([x]) => x > x0 && x < x1).reverse().map(([x, h]) => [x, BLADE.lo + h]), [x0, BLADE.lo + M.heightAt(s.prof, x0)]]);
  const still = [slabOn("foot", foot, z, z + 3), part("foot", (x, y, zz) => both(web2(y, zz), max(x0 - x, x - x1)), [x0, x1, -7.6, 0, z + 3, -4]), part("shell", (x, y, zz) => { let d = max(euro(y, zz), y, x0 - x, x - x1, R.plug - hypot(y, zz)); if (zz > 0) d = max(d, -max(hypot(x, y) - R.hole, zz - R.cap)); return d; }, [x0, x1, -8.5, 0, -8.5, R.top])];
  for (const deg of span(0, s.limit, s.limit > 5 ? (quick ? 6 : 24) : 3)) {
    const lean = deg < 3 ? (R.plug * sin(deg * RAD)) / 2 : 0, own = turnBy(deg);
    const parts = [plugPart(deg, x0, x1, false, [0]), pinPart("keypin0", T.KEYPIN(s.length), 0, st.tip, deg, st.off > 0.06 ? lean : 0), pinPart("driver0", T.DRIVER, 0, st.split, 0, st.off < -0.06 ? -lean : 0), part("key", (x, y, zz) => { const [n, u] = own(y, zz); return both(blade(x, u), abs(n) - 1); }, [x0, x1, -6, 6, -6, 6]), ...still];
    parts.forEach((a, p) => parts.forEach((b, q) => { if (q <= p || (p > 3 && q > 3)) return; const d = depth(a, b); if (d !== null && d < -TOL) { deep2++; console.log("  ", SLICE.names[i], a.name, b.name, (-d).toFixed(2), deg.toFixed(1)); } }));
    const drawn = s.whole(deg), svg = drawn.replace(/data-n="key-\w+"/g, 'data-n="key"').replace(/<path class="iso-halo"[^>]*>/, "");
    const o = Q.origin, kk = k.cameraOf(Q).k; rays2 += compare(`${SLICE.names[i]} ${deg.toFixed(0)}°`, svg, parts, Q, [o[0] - 10 * kk, o[1] - 23 * kk, o[0] + 10 * kk, o[1] + 20 * kk], quick ? 7 : 4, wrong2);
  }
});
console.log(`Fig 2: ${rays2} rays`); report("slices passing through", deep2); report("slice points drawn in the wrong order", wrong2.size); for (const [n, w] of wrong2) console.log("  ", n, `x${w.n}, first`, w.at);
console.log(failed ? "CHECK FAILED" : "check passed"); process.exitCode = failed ? 1 : 0;
