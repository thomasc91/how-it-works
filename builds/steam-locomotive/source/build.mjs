// A small 0-6-0 goods engine and its tender on a rolling length of track: build script.
// node build.mjs [--light] [--audit]
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../../../anatomy/kit/iso-kit.mjs";
import * as G from "../../../anatomy/kit/lathe.mjs";
import { tubePieces, tubeSvg } from "../../../anatomy/kit/tube.mjs";
import * as A from "../../../anatomy/kit/audit.mjs";
import { kitScript, glScript } from "../../../anatomy/scripts/inline-kit.mjs";
import { glCamera } from "../../../anatomy/kit/gl.mjs";
import * as M from "./model.mjs";
import { makePose } from "./pose.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const THEME = process.argv.includes("--light") ? "light" : "dark";
const L = M.LOCO;
const U = 40; // world units per metre

const W = 820;
const H = 440;
const AZ = 65;
const EL = 26;

// ---------- camera
const PLINTH = { x0: -11.9, x1: 6.5, y0: -2.15, y1: 2.95, z: -0.4, t: 0.22 };
const w3 = ([x, y, z]) => [x * U, y * U, z * U];
const P = k.fitProjection(
  [
    ...[PLINTH.x0, PLINTH.x1].flatMap((x) => [PLINTH.y0, PLINTH.y1].flatMap((y) => [w3([x, y, PLINTH.z - PLINTH.t - 0.14]), w3([x, y, PLINTH.z])])),
    w3([4.17, 0, 3.95]),
    w3([-3.0, -1.4, 3.66]),
    w3([1.5, -0.5, 5.7]),
  ],
  W,
  H,
  { pad: 26, azimuth: AZ, elevation: EL },
);
const V = G.viewOf(P);
const KS = G.scaleOf(P);
const at = (p) => k.iso(w3(p), P);
const atW = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const Ln = (d, style) => k.lineSvg(d, style);
const Dots = (pts, style) => k.dotsSvg(pts, style);
const path3 = (pts, closed = false) => k.pathOf(pts.map(at), closed);
const f2 = (v) => Math.round(v * 100) / 100;
const mid3 = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
const toneOf = (n) => G.toneOf(n, P);

function planeMatrix(o, ex, ey) {
  const p0 = atW(o);
  const px = atW(G.add3(o, ex));
  const py = atW(G.add3(o, ey));
  const v = (x) => x.toFixed(4);
  return `matrix(${v(px[0] - p0[0])} ${v(px[1] - p0[1])} ${v(py[0] - p0[0])} ${v(py[1] - p0[1])} ${p0[0].toFixed(2)} ${p0[1].toFixed(2)})`;
}
const planeY = (y) => planeMatrix([0, y * U, 0], [1, 0, 0], [0, 0, 1]);
const planeX = (x) => planeMatrix([x * U, 0, 0], [0, 1, 0], [0, 0, 1]);
const lp = ([a, b]) => `${f2(a * U)} ${f2(b * U)}`;
const lpath = (pts, closed = true) => `M${pts.map(lp).join("L")}${closed ? "Z" : ""}`;
const arcPts = (cx, cz, r, a0, a1, n = 24) => Array.from({ length: n + 1 }, (_, i) => {
  const a = a0 + ((a1 - a0) * i) / n;
  return [cx + r * Math.cos(a), cz + r * Math.sin(a)];
});

// ---------- recorder and drawing helpers (all sizes in metres)
const R = A.recorder(P);
const rec = R.solid;
function put(name, ref, svg, shapes = [], { bias = 0, ...rest } = {}) {
  return R.put({ name, at: w3(ref), bias, svg, shapes, piece: "loco", ...rest });
}
const wrap = (svg, id, transform) => (id ? `<g data-k="${id}"${transform ? ` transform="${transform}"` : ""}>${svg}</g>` : svg);

const signed = (poly) => poly.reduce((a, [x, y], i) => {
  const [x2, y2] = poly[(i + 1) % poly.length];
  return a + x * y2 - x2 * y;
}, 0);
const screenOriented = (pts) => (signed(pts) < 0 ? [...pts].reverse() : pts);
function runsOf(flags, want) {
  const count = flags.length;
  const runs = [];
  const start = flags.findIndex((flag, index) => flag !== flags[(index + count - 1) % count]);
  if (start < 0) return flags[0] === want ? [Array.from({ length: count + 1 }, (_, index) => index % count)] : [];
  let run = null;
  for (let step = 0; step < count; step++) {
    const index = (start + step) % count;
    if (flags[index] === want) {
      if (!run) run = [index];
      run.push((index + 1) % count);
    } else if (run) {
      runs.push(run);
      run = null;
    }
  }
  if (run) runs.push(run);
  return runs;
}
// Any simple polygon (world units) extruded along F.a from s0 to s1.
function prismPaths(F, poly, s0, s1) {
  const ring = signed(poly) > 0 ? poly : [...poly].reverse();
  const n = ring.length;
  const W3 = (s, [x, y]) => [F.o[0] + F.a[0] * s + F.u[0] * x + F.v[0] * y, F.o[1] + F.a[1] * s + F.u[1] * x + F.v[1] * y, F.o[2] + F.a[2] * s + F.u[2] * x + F.v[2] * y];
  const handed = G.dot3(G.cross3(F.u, F.v), F.a) > 0 ? 1 : -1;
  const capNear = G.dot3(F.a, V) > 0;
  const [nearS, farS] = capNear ? [s1, s0] : [s0, s1];
  const near = ring.map((p) => atW(W3(nearS, p)));
  const far = ring.map((p) => atW(W3(farS, p)));
  const normals = ring.map(([x0, y0], i) => {
    const [x1, y1] = ring[(i + 1) % n];
    return G.unit3(G.mul3(G.add3(G.mul3(F.u, y1 - y0), G.mul3(F.v, -(x1 - x0))), handed));
  });
  const facing = normals.map((m) => G.dot3(m, V) > 1e-9);
  const outline = [];
  const crease = [];
  for (const run of runsOf(facing, false)) outline.push(k.pathOf(run.map((i) => near[i])));
  for (const run of runsOf(facing, true)) {
    crease.push(k.pathOf(run.map((i) => near[i])));
    outline.push(k.pathOf(run.map((i) => far[i])));
  }
  for (let i = 0; i < n; i++) if (facing[(i + n - 1) % n] !== facing[i]) outline.push(k.pathOf([near[i], far[i]]));
  const parts = [k.pathOf(screenOriented(near), true), k.pathOf(screenOriented(far), true)];
  const buckets = [[], [], [], [], []];
  for (let i = 0; i < n; i++) {
    if (!facing[i]) continue;
    const quad = screenOriented([near[i], near[(i + 1) % n], far[(i + 1) % n], far[i]]);
    parts.push(k.pathOf(quad, true));
    buckets[toneOf(normals[i])].push(k.pathOf(quad, true));
  }
  const capTone = toneOf(capNear ? F.a : G.mul3(F.a, -1));
  buckets[capTone === 4 ? 4 : capTone].push(k.pathOf(screenOriented(near), true));
  return { fill: parts.join(""), outline: outline.join(""), crease: crease.join(""), top: buckets[4].join(""), shades: buckets.slice(0, 4).map((b) => b.join("")) };
}

const FR = (o, a, u, v) => G.frameOf(w3(o), a, u, v);
const FX = (o = [0, 0, 0]) => FR(o, [1, 0, 0], [0, 1, 0], [0, 0, 1]);
const FY = (o = [0, 0, 0]) => FR(o, [0, 1, 0], [1, 0, 0], [0, 0, 1]);
const FZ = (o = [0, 0, 0]) => FR(o, [0, 0, 1], [1, 0, 0], [0, 1, 0]);
const sc = (poly) => poly.map(([a, b]) => [a * U, b * U]);

function box(name, min, max, style = {}, { r = 0.012, steps = 2, bevel = 0, extra = "", inner = "", bias = 0, id, tr, owner } = {}) {
  const plan = { x: min[0] * U, y: min[1] * U, w: (max[0] - min[0]) * U, d: (max[1] - min[1]) * U, r: r * U };
  const shape = rec(A.slab(plan, min[2] * U, (max[2] - min[2]) * U, { name, owner }, steps));
  put(name, mid3(min, max), wrap(S(k.slabOf(plan, min[2] * U, (max[2] - min[2]) * U, P, steps, bevel), { tone: "mid", ...style, inner }) + extra, id, tr), [shape], { bias });
  return shape;
}
function prism(name, F, poly, s0, s1, style = {}, { extra = "", inner = "", bias = 0, ref, id, tr, record = true, owner } = {}) {
  const polyW = sc(poly);
  const shape = record ? rec(A.prism(F, polyW, s0 * U, s1 * U, { name, owner })) : null;
  const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length;
  const cy = poly.reduce((a, p) => a + p[1], 0) / poly.length;
  const centre = G.add3(G.add3(G.add3(F.o, G.mul3(F.a, ((s0 + s1) / 2) * U)), G.mul3(F.u, cx * U)), G.mul3(F.v, cy * U));
  put(name, ref ?? centre.map((v) => v / U), wrap(S(prismPaths(F, polyW, s0 * U, s1 * U), { tone: "mid", ...style, inner }) + extra, id, tr), shape ? [shape] : [], { bias });
  return shape;
}
function turned(name, F, profile, style = {}, { extra = "", inner = "", bias = 0, smooth, steps, rims, bevel = 0, owner, id, tr, ref, hole, posed } = {}) {
  const prof = profile.map(([s, r, sm]) => (sm ? [s * U, r * U, 1] : [s * U, r * U]));
  const opts = { bevel, ...(smooth !== undefined ? { smooth } : {}), ...(steps ? { steps } : {}), ...(rims ? { rims } : {}), ...(hole ? { hole: [hole[0] * U, hole[1] * U] } : {}) };
  const paths = G.solidOf(prof, F, P, opts);
  const m = (profile[0][0] + profile[profile.length - 1][0]) / 2;
  const solidShape = A.solid(F, prof, { name, owner });
  const shape = rec(posed ? A.moved(solidShape, w3([posed[0], 0, posed[1]])) : solidShape);
  put(name, ref ?? G.add3(F.o, G.mul3(F.a, m * U)).map((v) => v / U), wrap(S(paths, { tone: "mid", ...style, inner }) + extra, id, tr), [shape], { bias });
  return shape;
}
const disc = (name, F, s0, s1, r, style = {}, opts = {}) => turned(name, F, [[s0, r], [s1, r]], style, opts);
function ringBand(name, F, s0, s1, rIn, rOut, style = {}, { extra = "", bias = 0, id, tr, owner } = {}) {
  const paths = G.ringBand(s0 * U, s1 * U, rIn * U, rOut * U, F, P);
  const shape = rec(A.ring(F, s0 * U, s1 * U, rIn * U, rOut * U, { name, owner }));
  put(name, G.add3(F.o, G.mul3(F.a, ((s0 + s1) / 2) * U)).map((v) => v / U), wrap(S(paths, { tone: "mid", ...style }) + extra, id, tr), [shape], { bias });
  return shape;
}
function ball(name, c, r, style = {}, { bias = 0, extra = "" } = {}) {
  const shape = rec(A.ball(w3(c), r * U, { name }));
  put(name, c, S(G.sphereOf(w3(c), r * U, P, { steps: 28 }), { tone: "mid", ...style }) + extra, [shape], { bias });
  return shape;
}
// A drawing in the plane y = const (local coordinates in world units, x right, z up).
function planeItem(name, y, inner, ref, half, { bias = 0, id, tr } = {}) {
  const shape = rec(A.box(w3([ref[0] - half[0], y - 0.005, ref[1] - half[1]]), w3([ref[0] + half[0], y + 0.005, ref[1] + half[1]]), { name }));
  put(name, [ref[0], y, ref[1]], `<g transform="${planeY(y)}">${wrap(inner, id, tr)}</g>`, [shape], { bias });
}
const PIPES = [];
function pipe(name, points, r, { tone = "mid", bend = 2.6, maxLength = 0.6, gaps = [], flanges = [false, false], bias = 0.02, rings, limp = false, ends = [true, true] } = {}) {
  const route = G.fillet(points.map(w3), Math.max(bend * r * U, 3), 8, { P, tube: r * U });
  const total = G.pathLength(route);
  const FL = Math.max(1.4, r * U * 0.9);
  const g = [...gaps.map(([a, b]) => [a * U, b * U]), ...(flanges[0] ? [[0, FL]] : []), ...(flanges[1] ? [[total - FL, total]] : [])];
  R.route(name, route, r * U, { gaps: g, limp, piece: "loco", rims: flanges.map((on) => (on ? r * U * 1.8 : r * U)) });
  PIPES.push(name);
  tubePieces(route, r * U, P, { maxLength: maxLength * U, spacing: Math.max(0.6, Math.min(1.6, r * U)), gaps: g, ...(rings ? { rings } : {}) }).forEach((piece, index) =>
    put(`${name}:${index}`, piece.mid.map((v) => v / U), tubeSvg(piece, { tone }), [A.tube(piece.points, piece.radii)], { bias, route: name, chunk: index }),
  );
  [0, 1].forEach((index) => {
    const end = index ? route[route.length - 1] : route[0];
    const tangent = G.tangentAlong(route, index ? total : 0);
    if (flanges[index]) {
      const F = G.frameAlong(end, tangent);
      const [s0, s1] = index ? [-FL, 0] : [0, FL];
      const shape = rec(A.disc(F, s0, s1, r * U * 1.8, { name: `${name}.flange${index}`, owner: name }));
      put(`${name}.flange${index}`, G.add3(end, G.mul3(tangent, (s0 + s1) / 2)).map((v) => v / U), S(G.disc(s0, s1, r * U * 1.8, F, P, { steps: 24, bevel: 0.2 }), { tone: "mid" }), [shape], { bias: bias + 0.1 });
    } else if (ends[index]) {
      const size = Math.max(0.5, r * U * KS * 0.9);
      put(`${name}.end${index}`, end.map((v) => v / U), Dots([atW(end)], { size, tone: "hi" }), [A.ball(end, size / KS, { name: `${name}.end${index}`, owner: name })], { bias: bias + 0.15 });
    }
  });
  return route;
}

// ---------- the pose at build time (crank at front dead centre, 60% forward gear)
const GEAR0 = 0.6;
const G0 = M.gear(0, GEAR0 * L.dieMax);
const WEIGH = { at: [1.22, 1.3], arm: 0.3, rest: -0.35, swing: 0.41, lift: 0.55, reach: 0.1 };
{
  const tip = (gear) => [WEIGH.at[0] + WEIGH.arm * Math.cos(WEIGH.rest + gear * WEIGH.swing), WEIGH.at[1] + WEIGH.arm * Math.sin(WEIGH.rest + gear * WEIGH.swing)];
  WEIGH.tip0 = tip(GEAR0);
  const along = Math.atan2(G0.M[1] - G0.die[1], G0.M[0] - G0.die[0]);
  WEIGH.hold0 = [G0.die[0] + WEIGH.lift * Math.cos(along), G0.die[1] + WEIGH.lift * Math.sin(along)];
}
const TENDER_AXLES = [-5.3, -7.35, -9.4];
const TENDER_R = 0.5;
const REVERSER = [-3.62, 1.5];
const REGULATOR = [0.36, 2.72];
const pose = makePose(M, P, k.translateAlong, U, { weighshaft: WEIGH, lever: REVERSER, regulator: REGULATOR, tenderAxles: TENDER_AXLES, tenderZ: TENDER_R });
const POSE0 = new Map();
for (const [id, attr, value] of pose({ th: 0, thTender: 0, g: G0, gear: GEAR0, reg: 0 })) POSE0.set(`${id}|${attr}`, value);
const T0 = (id) => POSE0.get(`${id}|transform`) ?? "";

// =====================================================================================
// BACK LAYER: plinth and track (drawn before every sorted item)
const back = [];
const PL = { x: PLINTH.x0 * U, y: PLINTH.y0 * U, w: (PLINTH.x1 - PLINTH.x0) * U, d: (PLINTH.y1 - PLINTH.y0) * U, r: 0.3 * U };
const PZ0 = (PLINTH.z - PLINTH.t) * U;
back.push(`<path class="iso-halo" d="${k.haloOf(PL, PZ0 - 0.14 * U, PLINTH.t * U, P)}"/>`);
const byDepth = (points) => [...points].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));
for (const [x, y] of byDepth(k.corners(PL, 0.9 * U))) {
  back.push(S(k.cylinder(x, y, 0.42 * U, PZ0 - 0.14 * U, 0.05 * U, P, 32), { tone: "lo" }));
  back.push(S(k.cylinder(x, y, 0.32 * U, PZ0 - 0.09 * U, 0.09 * U, P, 32), { tone: "mid" }));
}
back.push(S(k.slabOf(PL, PZ0, PLINTH.t * U, P, 8, 1.4), { tone: "mid", inner: Ln(k.sideSeam(PL, PZ0 + 0.08 * U, P, 8), { tone: "faint" }) }));
back.push(Ln(k.planOutline(k.insetPlan(PL, 0.16 * U), PLINTH.z * U, P), { tone: "lo" }));
{
  const screws = k.corners(PL, 0.42 * U);
  back.push(Ln(screws.map(([x, y]) => k.ring(x, y, 0.09 * U, PLINTH.z * U, P, 16)).join(""), { tone: "lo" }));
  back.push(Dots(screws.map(([x, y]) => atW([x, y, PLINTH.z * U])), { size: 0.5 }));
}
// Ruler strip along the near edge, a tick every 0.25 m and a major every metre.
const STRIP = { x: -9.4 * U, y: 2.5 * U, w: 15.4 * U, d: 0.2 * U, r: 0.03 * U };
back.push(S(k.slabOf(STRIP, PLINTH.z * U, 0.6, P, 3), { tone: "lo", crease: "none" }));
{
  const t = k.topTicks(STRIP.x + 0.1 * U, STRIP.x + STRIP.w - 0.1 * U, 0.25 * U, 4, STRIP.y, PLINTH.z * U + 0.6, [0.07 * U, 0.13 * U], P);
  back.push(Ln(t.minor, { tone: "lo" }), Ln(t.major, { tone: "mid" }));
}
// Label plate at the left end of the plinth.
{
  const LB = { x: -11.45 * U, y: 2.02 * U, w: 1.6 * U, d: 0.62 * U, r: 0.04 * U };
  const z = PLINTH.z * U;
  back.push(S(k.slabOf(LB, z, 0.8, P, 3), { tone: "lo", crease: "none" }));
  back.push(Ln(k.planOutline(k.insetPlan(LB, 0.05 * U), z + 0.8, P, 3), { tone: "faint" }));
  back.push(Ln([1.05, 0.7, 0.85].map((len, i) => k.lineOnTop([LB.x + 0.14 * U, LB.y + (0.16 + i * 0.13) * U], [LB.x + (0.14 + len) * U, LB.y + (0.16 + i * 0.13) * U], z + 0.8, P)).join(""), { tone: "lo", free: true }));
  back.push(Dots([atW([LB.x + LB.w - 0.1 * U, LB.y + 0.1 * U, z + 0.8]), atW([LB.x + LB.w - 0.1 * U, LB.y + LB.d - 0.1 * U, z + 0.8])], { size: 0.45 }));
}

// Track bed: ballast with a scrolling stone texture, sleepers that roll past, two bullhead rails.
const BED = { x0: -11.45, x1: 6.05 };
const BALLAST_TOP = -0.2;
{
  const F = FX();
  const poly = [[-1.78, PLINTH.z], [1.78, PLINTH.z], [1.36, BALLAST_TOP], [-1.36, BALLAST_TOP]];
  back.push(S(prismPaths(F, sc(poly), BED.x0 * U, BED.x1 * U), { tone: "lo" }));
  rec(A.prism(F, sc(poly), BED.x0 * U, BED.x1 * U, { name: "stand.ballast", ground: true }));
  // Stone texture on the top face, as a pattern that slides with the track.
  const tm = planeMatrix([0, 0, BALLAST_TOP * U], [1, 0, 0], [0, 1, 0]);
  const top = lpath([[BED.x0, -1.36], [BED.x1, -1.36], [BED.x1, 1.36], [BED.x0, 1.36]]);
  back.push(`<g transform="${tm}"><defs><pattern id="sl-stones" patternUnits="userSpaceOnUse" width="${0.762 * U}" height="${0.36 * U}" data-k="stones"><g class="sl-stone">${Array.from({ length: 22 }, (_, i) => {
    const x = ((i * 37) % 29) / 29 * 0.762 * U;
    const y = ((i * 53) % 31) / 31 * 0.36 * U;
    return `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(0.35 + ((i * 7) % 5) * 0.1)}"/>`;
  }).join("")}</g></pattern></defs><path d="${top}" fill="url(#sl-stones)" class="sl-ballast-top"/></g>`);
}
const SLEEPER = { pitch: 0.762, w: 0.25, half: 1.3, z0: -0.3, z1: -0.17 };
const BED_LEN = BED.x1 - BED.x0;
const SLEEPERS = Math.ceil(BED_LEN / SLEEPER.pitch) + 1;
const RAIL_Y = 0.7175;
const sleeperSvg = (() => {
  const plan = { x: (-SLEEPER.w / 2) * U, y: -SLEEPER.half * U, w: SLEEPER.w * U, d: SLEEPER.half * 2 * U, r: 0.015 * U };
  return S(k.slabOf(plan, SLEEPER.z0 * U, (SLEEPER.z1 - SLEEPER.z0) * U, P, 2, 0.4), { tone: "mid", inner: Ln(k.sideSeam(plan, (SLEEPER.z0 + 0.06) * U, P, 2), { tone: "faint" }) }) +
    Dots([-1.05, 1.05].map((y) => at([0, y, SLEEPER.z1])), { size: 0.45, tone: "lo" });
})();
// Chairs: the base and inner jaw sit behind the rail, the outer jaw and its key in front.
const chairBack = (ry) => {
  const s = Math.sign(ry);
  const base = { x: -0.09 * U, y: (ry - 0.12) * U, w: 0.18 * U, d: 0.24 * U, r: 0.02 * U };
  const jaw = { x: -0.07 * U, y: (ry - (s > 0 ? 0.05 : -0.02)) * U, w: 0.14 * U, d: 0.03 * U, r: 0.006 * U };
  return S(k.slabOf(base, SLEEPER.z1 * U, 0.025 * U, P, 2), { tone: "lo" }) + S(k.slabOf(jaw, (SLEEPER.z1 + 0.025) * U, 0.07 * U, P, 2), { tone: "mid" });
};
const chairFront = (ry) => {
  const s = Math.sign(ry);
  const jaw = { x: -0.07 * U, y: (ry + (s > 0 ? 0.02 : -0.05)) * U, w: 0.14 * U, d: 0.03 * U, r: 0.006 * U };
  const key = { x: -0.1 * U, y: (ry + (s > 0 ? 0.035 : -0.06)) * U, w: 0.2 * U, d: 0.025 * U, r: 0.006 * U };
  return S(k.slabOf(jaw, (SLEEPER.z1 + 0.025) * U, 0.07 * U, P, 2), { tone: "mid" }) + S(k.slabOf(key, (SLEEPER.z1 + 0.05) * U, 0.05 * U, P, 2), { tone: "lo" });
};
const sleeperLayer = (fn, cls) => `<g class="${cls}">${Array.from({ length: SLEEPERS }, (_, i) => `<g data-slp="${i}">${fn()}</g>`).join("")}</g>`;
back.push(sleeperLayer(() => sleeperSvg, "sl-sleepers"));
function railSvg(ry) {
  const F = FX();
  const parts = [
    [[ry - 0.036, -0.14], [ry + 0.036, -0.14], [ry + 0.036, -0.12], [ry - 0.036, -0.12]],
    [[ry - 0.01, -0.12], [ry + 0.01, -0.12], [ry + 0.01, -0.045], [ry - 0.01, -0.045]],
    [[ry - 0.034, -0.045], [ry + 0.034, -0.045], [ry + 0.034, -0.008], [ry + 0.03, 0], [ry - 0.03, 0], [ry - 0.034, -0.008]],
  ];
  parts.forEach((poly, i) => rec(A.prism(F, sc(poly), BED.x0 * U, BED.x1 * U, { name: `stand.rail${ry > 0 ? "N" : "F"}${i}`, ground: true })));
  return parts.map((poly, i) => S(prismPaths(F, sc(poly), BED.x0 * U, BED.x1 * U), { tone: i === 2 ? "hi" : "mid" })).join("");
}
for (const ry of [-RAIL_Y, RAIL_Y]) {
  back.push(sleeperLayer(() => chairBack(ry), "sl-chairs"));
  back.push(railSvg(ry));
  back.push(sleeperLayer(() => chairFront(ry), "sl-chairs"));
}

// =====================================================================================
// THE ENGINE
const AX = L.axles;
const AZ_ = L.axleZ;
const WR = L.wheelR;
const NEAR = 1; // +y is the near (left-hand) side
let BARREL, FIREBOX;
const BZ = 2.55; // boiler centre line

// --- frames, both sides, with horn gaps for the axleboxes
function framePoly() {
  const pts = [[-3.85, 1.475], [4.72, 1.475], [4.72, 0.62], [4.3, 0.42]];
  for (const ax of [...AX].sort((a, b) => b - a)) pts.push([ax + 0.2, 0.42], [ax + 0.2, 0.96], [ax - 0.2, 0.96], [ax - 0.2, 0.42]);
  pts.push([-3.5, 0.42], [-3.85, 0.7]);
  return pts;
}
prism("frame.far", FY(), framePoly(), -0.63, -0.6, { tone: "lo" });
prism("frame.near", FY(), framePoly(), 0.6, 0.63, { tone: "mid" }, { owner: "frame",
  extra: Ln(path3([[-3.4, 0.63, 1.2], [4.3, 0.63, 1.2]]), { tone: "faint" }) +
    Dots([-3.2, -1.2, 1.1, 3.2, 4.1].flatMap((x) => [at([x, 0.63, 1.38]), at([x + 0.12, 0.63, 1.38])]), { size: 0.45, tone: "lo" }),
});
// Axleboxes in their horns, with underhung leaf springs and hangers.
AX.forEach((ax, i) => {
  box(`horn${i}.a`, [ax - 0.2, 0.63, 0.5], [ax - 0.16, 0.68, 0.98], { tone: "lo" }, { owner: "frame" });
  box(`horn${i}.b`, [ax + 0.16, 0.63, 0.5], [ax + 0.2, 0.68, 0.98], { tone: "lo" }, { owner: "frame" });
  box(`axlebox${i}`, [ax - 0.16, 0.63, 0.55], [ax + 0.16, 0.7, 0.86], { tone: "mid" }, { owner: "frame", bevel: 0.4, extra: Dots([at([ax - 0.1, 0.7, 0.8]), at([ax + 0.1, 0.7, 0.8])], { size: 0.45, tone: "lo" }) });
  {
    const a = { x: (ax - 0.42) * U, y: 0.61 * U, w: 0.84 * U, d: 0.06 * U, r: 0.006 * U };
    const b = { x: (ax - 0.06) * U, y: 0.6 * U, w: 0.12 * U, d: 0.08 * U, r: 0.006 * U };
    const svg = S(k.slabOf(a, 0.44 * U, 0.06 * U, P, 2), { tone: "lo" }) + Ln([0.46, 0.48].map((z) => path3([[ax - 0.42, 0.67, z], [ax + 0.42, 0.67, z]])).join(""), { tone: "faint" }) + S(k.slabOf(b, 0.42 * U, 0.13 * U, P, 2), { tone: "mid" });
    put(`spring${i}`, [ax, 0.64, 0.48], svg, [rec(A.slab(a, 0.44 * U, 0.06 * U, { name: `spring${i}`, owner: "frame" }, 2)), rec(A.slab(b, 0.42 * U, 0.13 * U, { name: `spring${i}.buckle`, owner: "frame" }, 2))]);
  }
});

// --- wheels
const spokePolys = (count, rHub, rRim, wHub, wRim) => Array.from({ length: count }, (_, i) => {
  const a = (i / count) * Math.PI * 2 + Math.PI / count;
  const c = Math.cos(a), s = Math.sin(a);
  const n = [-s, c];
  return [[rHub * c + n[0] * wHub, rHub * s + n[1] * wHub], [rRim * c + n[0] * wRim, rRim * s + n[1] * wRim], [rRim * c - n[0] * wRim, rRim * s - n[1] * wRim], [rHub * c - n[0] * wHub, rHub * s - n[1] * wHub]];
});
function wheelFace(ax, az, { count, rHub, rRim, wHub, wRim, weight }) {
  const polys = spokePolys(count, rHub, rRim, wHub, wRim).map((poly) => poly.map(([x, z]) => [ax + x, az + z]));
  const face = polys.map((poly) => lpath(poly)).join("");
  let w = "";
  if (weight) {
    // Balance weight opposite the crank, cast between the spokes.
    const outer = arcPts(ax, az, rRim - 0.005, Math.PI - weight, Math.PI + weight, 20);
    const inner = arcPts(ax, az, rRim * 0.55, Math.PI + weight * 0.8, Math.PI - weight * 0.8, 16);
    w = lpath([...outer, ...inner]);
  }
  return { face, weight: w };
}
// One wheel as one item: flange, tyre and rim, the turning spokes and balance weight, then the hub.
function wheel(prefix, ax, az, r, side, idx, { count, crank, tender = false }) {
  const s = side > 0 ? 1 : -1;
  const F = FY([ax, 0, az]);
  const rimIn = r - 0.12;
  const tone = side > 0 ? "mid" : "lo";
  const owner = prefix;
  const svgs = [];
  const shapes = [];
  const [fl0, fl1] = s > 0 ? [0.665, 0.68] : [-0.68, -0.665];
  const [ty0, ty1] = s > 0 ? [0.68, 0.8] : [-0.8, -0.68];
  const yOut = s > 0 ? 0.8 : -0.8;
  svgs.push(S(G.ringBand(fl0 * U, fl1 * U, (r - 0.05) * U, (r + 0.03) * U, F, P), { tone: "lo" }));
  shapes.push(rec(A.ring(F, fl0 * U, fl1 * U, (r - 0.05) * U, (r + 0.03) * U, { name: `${prefix}.flange`, owner })));
  svgs.push(S(G.ringBand(ty0 * U, ty1 * U, rimIn * U, r * U, F, P), { tone }) + (side > 0 ? Ln(G.circleOf(F, yOut * U, (r - 0.055) * U, P, 96), { tone: "faint" }) : ""));
  shapes.push(rec(A.ring(F, ty0 * U, ty1 * U, rimIn * U, r * U, { name: `${prefix}.tyre`, owner })));
  const wf = wheelFace(ax, az, { count, rHub: 0.15 * (r / 0.7), rRim: rimIn, wHub: 0.04 * (r / 0.7), wRim: 0.028 * (r / 0.7), weight: crank && !tender ? 0.75 : 0 });
  const id = side > 0 ? (tender ? `tspk${idx}` : `spk${idx}`) : tender ? `tfspk${idx}` : `fspk${idx}`;
  const yb = s > 0 ? 0.71 : -0.785, yf = s > 0 ? 0.785 : -0.71;
  const rot = T0(id);
  svgs.push(`<g transform="${planeY(yb)}"><g data-k="${id}" transform="${rot}"><path class="iso-shade" data-shade="0" d="${wf.face}${wf.weight}"/><path class="iso-line" data-tone="lo" d="${wf.face}${wf.weight}"/></g></g>`);
  svgs.push(`<g transform="${planeY(yf)}"><g data-k="${id}" transform="${rot}"><path class="iso-top" d="${wf.face}"/><path class="iso-shade" data-shade="2" d="${wf.weight}"/><path class="iso-line" data-tone="${tone}" d="${wf.face}${wf.weight}"/></g></g>`);
  shapes.push(rec(A.disc(F, Math.min(yb, yf) * U, Math.max(yb, yf) * U, (rimIn + 0.002) * U, { name: `${prefix}.spokes`, owner })));
  const hubR = 0.17 * (r / 0.7);
  const [h0, h1] = s > 0 ? [0.7, 0.83] : [-0.83, -0.7];
  svgs.push(S(G.disc(h0 * U, h1 * U, hubR * U, F, P, { bevel: 0.3 }), { tone }));
  shapes.push(rec(A.disc(F, h0 * U, h1 * U, hubR * U, { name: `${prefix}.hub`, owner })));
  if (side > 0) {
    svgs.push(S(G.disc(0.83 * U, 0.85 * U, hubR * 0.5 * U, F, P), { tone: "hi" }) + Dots([at([ax, 0.85, az])], { size: 0.5, tone: "mid" }));
    shapes.push(rec(A.disc(F, 0.83 * U, 0.85 * U, hubR * 0.5 * U, { name: `${prefix}.cap`, owner })));
  }
  put(prefix, [ax, (ty0 + ty1) / 2, az], svgs.join(""), shapes, { bias: 0.02 });
}
AX.forEach((ax, i) => {
  wheel(`wheel${i}.far`, ax, AZ_, WR, -1, i, { count: 15, crank: true });
  wheel(`wheel${i}`, ax, AZ_, WR, 1, i, { count: 15, crank: true });
});
// Crank bosses and crankpins, built at front dead centre and carried round by the pose.
AX.forEach((ax, i) => {
  const c = [ax + L.crank, AZ_];
  const F = FY([c[0], 0, c[1]]);
  const svg = S(G.disc(0.78 * U, 0.835 * U, 0.13 * U, F, P, { bevel: 0.3 }), { tone: "mid" }) + S(G.disc(0.835 * U, 0.845 * U, 0.055 * U, F, P), { tone: "hi" });
  const shapes = [rec(A.disc(F, 0.78 * U, 0.835 * U, 0.13 * U, { name: `cboss${i}`, owner: "motion" })), rec(A.disc(F, 0.835 * U, 0.845 * U, 0.055 * U, { name: `cpin${i}`, owner: "motion" }))];
  put(`cboss${i}`, [c[0], 0.81, c[1]], wrap(svg, `cboss${i}`, T0(`cboss${i}`)), shapes, { bias: 0.03 });
});
// Brake blocks behind each wheel, hung from the frames.
AX.forEach((ax, i) => {
  const a0 = Math.PI - 0.22, a1 = Math.PI + 0.22;
  const poly = [...arcPts(ax, AZ_, WR + 0.012, a0, a1, 8), ...arcPts(ax, AZ_, WR + 0.08, a1, a0, 8)];
  prism(`brake${i}.block`, FY(), poly, 0.725, 0.795, { tone: "lo" }, { owner: `brake${i}` });
  box(`brake${i}.hanger`, [ax - WR - 0.07, 0.63, 0.75], [ax - WR - 0.03, 0.73, 1.4], { tone: "lo" }, { owner: `brake${i}` });
});

// --- coupling rod, connecting rod and crosshead
const crankAt = (ax) => [ax + L.crank, AZ_];
{
  const a = crankAt(AX[0]), b = crankAt(AX[2]);
  const poly = [[b[0], b[1] - 0.045], [a[0], a[1] - 0.045], [a[0], a[1] + 0.045], [b[0], b[1] + 0.045]];
  const flute = Ln(path3([[b[0] + 0.2, 0.885, AZ_], [a[0] - 0.2, 0.885, AZ_]]), { tone: "faint" });
  const svgs = [S(prismPaths(FY(), sc(poly), 0.845 * U, 0.885 * U), { tone: "hi" }) + flute];
  const shapes = [rec(A.prism(FY(), sc(poly), 0.845 * U, 0.885 * U, { name: "crod.shank", owner: "motion" }))];
  AX.forEach((ax, i) => {
    const F = FY([ax + L.crank, 0, AZ_]);
    svgs.push(S(G.disc(0.845 * U, 0.885 * U, 0.095 * U, F, P), { tone: "hi" }));
    shapes.push(rec(A.disc(F, 0.845 * U, 0.885 * U, 0.095 * U, { name: `crod.boss${i}`, owner: "motion" })));
    if (i !== L.main) {
      svgs.push(S(G.disc(0.885 * U, 0.905 * U, 0.07 * U, F, P), { tone: "mid" }));
      shapes.push(rec(A.disc(F, 0.885 * U, 0.905 * U, 0.07 * U, { name: `crod.nut${i}`, owner: "motion" })));
    }
  });
  put("crod", [AX[1], 0.865, AZ_], wrap(svgs.join(""), "crod", T0("crod")), shapes, { bias: 0.01 });
}
// A rod shank: two flat copies in two planes, carried by a plane-local transform. `from` and `to`
// are where its ends are at build time, so the recorded shape is the drawn one.
function shankSvg(id, y0, y1, length, h0, h1, { tone = "hi", flute = true } = {}) {
  const d = lpath([[0, -h0], [length, -h1], [length, h1], [0, h0]]);
  const fl = flute ? `<path class="iso-line" data-tone="faint" d="${lpath([[0.16, -0.012], [length - 0.16, -0.012], [length - 0.16, 0.012], [0.16, 0.012]])}"/>` : "";
  const t = T0(id);
  return `<g transform="${planeY(y0)}"><g data-k="${id}" transform="${t}"><path class="iso-top" d="${d}"/><path class="iso-line" data-tone="mid" d="${d}"/></g></g>` +
    `<g transform="${planeY(y1)}"><g data-k="${id}" transform="${t}"><path class="iso-shade" data-shade="${toneOf([0, 1, 0])}" d="${d}"/>${fl}<path class="iso-line" data-tone="${tone}" d="${d}"/></g></g>`;
}
function shankShape(name, y0, y1, from, to, h, owner) {
  const c = [(from[0] + to[0]) / 2, (y0 + y1) / 2, (from[1] + to[1]) / 2];
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const dir = [(to[0] - from[0]) / len, 0, (to[1] - from[1]) / len];
  return rec(A.orientedBox(w3(c), [dir, [0, 1, 0], [-dir[2], 0, dir[0]]], [(len / 2) * U, ((y1 - y0) / 2) * U, h * U], { name, owner }));
}
const discSvg = (F, s0, s1, r, style, opts = {}) => S(G.disc(s0 * U, s1 * U, r * U, F, P, opts), style);
const discShape = (name, F, s0, s1, r, owner, posed) => {
  const shape = A.disc(F, s0 * U, s1 * U, r * U, { name, owner });
  return rec(posed ? A.moved(shape, w3([posed[0], 0, posed[1]])) : shape);
};
const X0 = M.crossheadX(0);
{
  // Connecting rod: shank, then the big end on the main crankpin and the small end on the crosshead pin.
  const C0 = crankAt(0);
  const bigF = FY([C0[0], 0, AZ_]);
  const smallF = FY([X0, 0, AZ_]);
  const cupF = FZ([C0[0] - 0.02, 0.93, 0]);
  const svg = shankSvg("conrod", 0.905, 0.955, L.rod, 0.05, 0.065) +
    wrap(discSvg(bigF, 0.9, 0.96, 0.125, { tone: "hi" }, { bevel: 0.3 }) + discSvg(cupF, AZ_ + 0.12, AZ_ + 0.19, 0.03, { tone: "mid" }), "big", T0("big")) +
    wrap(discSvg(smallF, 0.905, 0.955, 0.08, { tone: "hi" }), "small", T0("small"));
  put("conrod", [(X0 + C0[0]) / 2, 0.93, AZ_], svg, [
    shankShape("conrod.shank", 0.905, 0.955, [X0, AZ_], C0, 0.06, "motion"),
    discShape("conrod.big", bigF, 0.9, 0.96, 0.125, "motion"),
    discShape("conrod.oilcup", cupF, AZ_ + 0.12, AZ_ + 0.19, 0.03, "motion"),
    discShape("conrod.small", smallF, 0.905, 0.955, 0.08, "motion"),
  ], { bias: 0.01 });
}
// Slide bars, the crosshead between them, and the bracket that hangs the bars from the running plate.
box("slidebar.low", [2.25, 0.985, 0.57], [3.62, 1.055, 0.61], { tone: "mid" }, { bevel: 0.3, owner: "bars" });
{
  const svgs = [];
  const shapes = [];
  const add = (nm, min, max, style, owner = "motion") => {
    const plan = { x: min[0] * U, y: min[1] * U, w: (max[0] - min[0]) * U, d: (max[1] - min[1]) * U, r: 0.008 * U };
    svgs.push(S(k.slabOf(plan, min[2] * U, (max[2] - min[2]) * U, P, 2, 0.3), style));
    shapes.push(rec(A.slab(plan, min[2] * U, (max[2] - min[2]) * U, { name: nm, owner }, 2)));
  };
  add("xhead.drop", [X0 - 0.085, 1.08, 0.37], [X0 - 0.015, 1.115, 0.64], { tone: "mid" });
  add("xhead.body", [X0 - 0.17, 0.93, 0.615], [X0 + 0.15, 1.11, 0.785], { tone: "hi", lit: true });
  const pinF = FY([X0, 0, AZ_]);
  svgs.push(discSvg(pinF, 1.11, 1.135, 0.05, { tone: "mid" }));
  shapes.push(discShape("xhead.pin", pinF, 1.11, 1.135, 0.05, "motion"));
  const uF = FY([X0 + L.dropDX, 0, L.dropZ]);
  svgs.push(discSvg(uF, 1.115, 1.3, 0.035, { tone: "mid" }));
  shapes.push(discShape("xhead.unionpin", uF, 1.115, 1.3, 0.035, "gear"));
  svgs.push(Ln(path3([[X0 - 0.17, 1.11, 0.66], [X0 + 0.15, 1.11, 0.66]]) + path3([[X0 - 0.17, 1.11, 0.74], [X0 + 0.15, 1.11, 0.74]]), { tone: "faint" }));
  put("xhead", [X0, 1.02, AZ_], wrap(svgs.join(""), "xhead", T0("xhead")), shapes, { bias: 0.02 });
}
box("slidebar.high", [2.25, 0.985, 0.79], [3.62, 1.055, 0.83], { tone: "mid" }, { bevel: 0.3, owner: "bars", extra: Dots([2.32, 3.52].map((x) => at([x, 1.055, 0.81])), { size: 0.45, tone: "lo" }) });
box("slidebar.bracket", [2.17, 0.985, 0.55], [2.25, 1.1, 1.475], { tone: "lo" }, { owner: "bars", extra: Dots([0.9, 1.3].map((z) => at([2.21, 1.1, z])), { size: 0.45, tone: "lo" }) });
// Piston rod outside the cylinder: one rod, clipped at the gland face so it slides out of it.
{
  const F = FX([0, 1.02, AZ_]);
  const rod = S(G.disc((X0 + 0.15) * U, (X0 + L.pistonRod) * U, 0.045 * U, F, P), { tone: "hi", lit: true });
  const hull = G.hullOf([2.3, 3.56].flatMap((x) => [0.9, 1.15].flatMap((y) => [0.6, 0.8].map((z) => at([x, y, z])))));
  const clip = k.pathOf(hull, true);
  const shape = rec(A.disc(F, (X0 + 0.15) * U, 3.56 * U, 0.045 * U, { name: "pistonrod", owner: "motion" }));
  put("pistonrod", [3.4, 1.02, AZ_], `<clipPath id="sl-rodclip"><path d="${clip}"/></clipPath><g clip-path="url(#sl-rodclip)">${wrap(rod, "xhead", T0("xhead"))}</g>`, [shape], { bias: 0.01 });
}

// --- Walschaerts valve gear
const MAIN = AX[L.main];
const FOOT0 = [L.trunnion[0], L.trunnion[1] - L.linkFoot];
const M0 = [L.spindleX, L.spindleZ - L.leverA];
const B0 = [L.spindleX, L.spindleZ - L.leverA - L.leverB];
const sub2 = (a, b) => [a[0] - b[0], a[1] - b[1]];
{
  // Return crank turning with the wheel, the eccentric rod and its pins: one item.
  const c = [MAIN + L.crank, AZ_];
  const e = M.returnPin(0);
  const poly = [[c[0], c[1] - 0.055], [c[0] + 0.02, c[1] + 0.05], [e[0] + 0.035, e[1] + 0.03], [e[0] - 0.03, e[1] + 0.02], [e[0] - 0.02, e[1] - 0.03]];
  const d = lpath(poly);
  const t = T0("retcrank");
  const ret = `<g transform="${planeY(0.965)}"><g data-k="retcrank" transform="${t}"><path class="iso-top" d="${d}"/><path class="iso-line" data-tone="mid" d="${d}"/></g></g><g transform="${planeY(1.005)}"><g data-k="retcrank" transform="${t}"><path class="iso-shade" data-shade="${toneOf([0, 1, 0])}" d="${d}"/><path class="iso-line" data-tone="hi" d="${d}"/></g></g>`;
  const eF = FY([e[0], 0, e[1]]);
  const svg = ret + shankSvg("eccrod", 1.015, 1.045, M.ECC_ROD, 0.03, 0.03) + wrap(discSvg(eF, 1.005, 1.06, 0.045, { tone: "hi" }), "retpin", T0("retpin"));
  put("retgear", [MAIN + 0.5, 1.0, 0.8], svg, [
    rec(A.box(w3([MAIN - 0.05, 0.965, AZ_ - 0.06]), w3([MAIN + 0.33, 1.005, AZ_ + 0.14]), { name: "retcrank", owner: "gear" })),
    shankShape("eccrod", 1.015, 1.045, G0.E, G0.foot, 0.03, "gear"),
    discShape("retpin", eF, 1.005, 1.06, 0.045, "gear"),
  ], { bias: 0.01 });
}
{
  // Expansion link rocking on its trunnion, with the die block, the trunnion and the foot pin: one item.
  const [tx, tz] = L.trunnion;
  const curve = (rho, off) => {
    const [cx, cz] = M.linkCurve(rho);
    return [tx + cx + off, tz + cz];
  };
  const outer = [];
  for (let i = 0; i <= 16; i++) outer.push(curve(-0.2 + (0.4 * i) / 16, 0.045));
  const tail = [[tx + 0.03, tz - 0.21], [tx + 0.04, tz - L.linkFoot - 0.02], [tx - 0.04, tz - L.linkFoot - 0.02], [tx - 0.03, tz - 0.21]];
  const inner = [];
  for (let i = 16; i >= 0; i--) inner.push(curve(-0.2 + (0.4 * i) / 16, -0.045));
  const plate = lpath([...outer, ...inner.slice(0, 7), ...tail, ...inner.slice(10)]);
  const slot = [];
  for (let i = 0; i <= 12; i++) slot.push(curve(-0.17 + (0.34 * i) / 12, 0.016));
  for (let i = 12; i >= 0; i--) slot.push(curve(-0.17 + (0.34 * i) / 12, -0.016));
  const slotD = lpath(slot);
  const t = T0("link");
  const link = `<g transform="${planeY(1.1)}"><g data-k="link" transform="${t}"><path class="iso-top" d="${plate}"/><path class="iso-line" data-tone="mid" d="${plate}"/></g></g>` +
    `<g transform="${planeY(1.145)}"><g data-k="link" transform="${t}"><path class="iso-shade" data-shade="${toneOf([0, 1, 0])}" d="${plate}"/><path class="sl-void" d="${slotD}"/><path class="iso-line" data-tone="hi" d="${plate}${slotD}"/></g></g>`;
  const dieD = lpath([[-0.03, -0.04], [0.03, -0.04], [0.03, 0.04], [-0.03, 0.04]]);
  const dt = T0("die");
  const die = `<g transform="${planeY(1.135)}"><g data-k="die" transform="${dt}"><path class="iso-shade" data-shade="1" d="${dieD}"/><path class="iso-line" data-tone="mid" d="${dieD}"/></g></g><g transform="${planeY(1.155)}"><g data-k="die" transform="${dt}"><path class="iso-top" d="${dieD}"/><circle class="sl-pin" r="${f2(0.018 * U)}"/><path class="iso-line" data-tone="hi" d="${dieD}"/></g></g>`;
  const tF = FY([tx, 0, tz]);
  const fF = FY([FOOT0[0], 0, FOOT0[1]]);
  const svg = wrap(discSvg(fF, 1.045, 1.1, 0.035, { tone: "hi" }), "foot", T0("foot")) + link + die + discSvg(tF, 1.145, 1.18, 0.045, { tone: "mid" }) + wrap(discSvg(fF, 1.145, 1.16, 0.035, { tone: "hi" }), "foot", T0("foot"));
  put("link", [tx, 1.12, tz - 0.05], svg, [
    discShape("footpin", fF, 1.045, 1.16, 0.035, "gear", sub2(G0.foot, FOOT0)),
    rec(A.orientedBox(w3([tx, 1.1225, tz - 0.05]), [[Math.cos(G0.phi), 0, Math.sin(G0.phi)], [0, 1, 0], [-Math.sin(G0.phi), 0, Math.cos(G0.phi)]], [0.05 * U, 0.0225 * U, 0.28 * U], { name: "link", owner: "gear" })),
    discShape("link.trunnion", tF, 1.145, 1.18, 0.045, "gear"),
  ], { bias: 0.01 });
  box("link.bracket", [tx - 0.08, 1.18, tz - 0.06], [tx + 0.08, 1.215, 1.475], { tone: "lo" }, { owner: "gear", extra: Dots([at([tx - 0.04, 1.215, 1.4]), at([tx + 0.04, 1.215, 1.4])], { size: 0.45, tone: "lo" }) });
}
{
  // Radius rod, union link and combination lever, with their pins.
  const mF = FY([M0[0], 0, M0[1]]);
  const bF = FY([B0[0], 0, B0[1]]);
  put("radrod", [2.2, 1.175, 1.15], shankSvg("radrod", 1.16, 1.19, M.RADIUS_ROD, 0.03, 0.035), [shankShape("radrod", 1.16, 1.19, G0.die, G0.M, 0.035, "gear")], { bias: 0.01 });
  put("union", [3.05, 1.285, 0.37], shankSvg("union", 1.27, 1.3, M.UNION, 0.025, 0.025, { flute: false }), [shankShape("union", 1.27, 1.3, G0.U, G0.B, 0.025, "gear")], { bias: 0.01 });
  put("lever", [L.spindleX, 1.33, 0.78], shankSvg("lever", 1.315, 1.345, L.leverA + L.leverB, 0.035, 0.028) + wrap(discSvg(mF, 1.16, 1.35, 0.032, { tone: "hi" }), "mpin", T0("mpin")) + wrap(discSvg(bF, 1.27, 1.35, 0.03, { tone: "hi" }), "bpin", T0("bpin")), [
    shankShape("lever", 1.315, 1.345, G0.T, G0.B, 0.035, "gear"),
    discShape("mpin", mF, 1.16, 1.35, 0.032, "gear", sub2(G0.M, M0)),
    discShape("bpin", bF, 1.27, 1.35, 0.03, "gear", sub2(G0.B, B0)),
  ], { bias: 0.02 });
}
// Valve spindle and its crosshead, sliding on a guide.
{
  const T = M.valveMid();
  const off = [G0.xT - T, 0];
  const svgs = [];
  const shapes = [];
  const plan = { x: (T - 0.07) * U, y: 1.0 * U, w: 0.14 * U, d: 0.14 * U, r: 0.008 * U };
  svgs.push(S(k.slabOf(plan, 1.15 * U, 0.1 * U, P, 2, 0.3), { tone: "hi" }));
  shapes.push(rec(A.moved(A.slab(plan, 1.15 * U, 0.1 * U, { name: "valve.xhead", owner: "gear" }, 2), w3([off[0], 0, 0]))));
  const tF = FY([T, 0, L.spindleZ]);
  svgs.push(discSvg(tF, 1.14, 1.35, 0.024, { tone: "mid" }));
  shapes.push(discShape("valve.pin", tF, 1.14, 1.35, 0.024, "gear", off));
  const F = FX([0, 1.06, L.spindleZ]);
  const hull = G.hullOf([3.0, 3.58].flatMap((x) => [0.98, 1.14].flatMap((y) => [1.15, 1.25].map((z) => at([x, y, z])))));
  const rod = S(G.disc((T + 0.07) * U, (T + 0.9) * U, 0.022 * U, F, P), { tone: "hi" });
  shapes.push(rec(A.disc(F, (G0.xT + 0.07) * U, 3.58 * U, 0.022 * U, { name: "valve.spindle", owner: "gear" })));
  put("valve", [T + 0.1, 1.06, L.spindleZ], `<clipPath id="sl-spclip"><path d="${k.pathOf(hull, true)}"/></clipPath><g clip-path="url(#sl-spclip)">${wrap(rod, "valve", T0("valve"))}</g>${wrap(svgs.join(""), "valve", T0("valve"))}`, shapes, { bias: 0.02 });
  box("valve.guide", [T - 0.2, 1.0, 1.125], [3.58, 1.12, 1.15], { tone: "lo" }, { owner: "gear" });
}
// Weighshaft, its arms, the lifting link and the reach rod to the cab.
{
  const [wx, wz] = WEIGH.at;
  disc("weighshaft", FY([wx, 0, wz]), 0.63, 1.23, 0.04, { tone: "mid" }, { owner: "gear" });
  disc("weighshaft.outer", FY([wx, 0, wz]), 1.25, 1.39, 0.035, { tone: "mid" }, { owner: "gear" });
  const tip0 = [wx + WEIGH.arm * Math.cos(WEIGH.rest), wz + WEIGH.arm * Math.sin(WEIGH.rest)];
  const up0 = [wx + 0.06, wz + 0.3];
  const low = lpath([[wx, wz - 0.035], [tip0[0], tip0[1] - 0.025], [tip0[0], tip0[1] + 0.025], [wx, wz + 0.035]]);
  const high = lpath([[wx - 0.03, wz], [up0[0] - 0.02, up0[1]], [up0[0] + 0.02, up0[1]], [wx + 0.03, wz]]);
  const t = T0("warm");
  put("warm", [wx, 1.24, wz], `<g transform="${planeY(1.24)}"><g data-k="warm" transform="${t}"><path class="iso-shade" data-shade="${toneOf([0, 1, 0])}" d="${low}"/><path class="iso-line" data-tone="hi" d="${low}"/></g></g>`, [rec(A.box(w3([wx - 0.05, 1.23, wz - 0.15]), w3([wx + 0.32, 1.25, wz + 0.05]), { name: "warm", owner: "gear" }))], { bias: 0.02 });
  put("warm.up", [wx, 1.4, wz + 0.15], `<g transform="${planeY(1.4)}"><g data-k="warm" transform="${t}"><path class="iso-shade" data-shade="${toneOf([0, 1, 0])}" d="${high}"/><path class="iso-line" data-tone="hi" d="${high}"/></g></g>`, [rec(A.box(w3([wx - 0.04, 1.39, wz]), w3([wx + 0.09, 1.41, wz + 0.31]), { name: "warm.up", owner: "gear" }))], { bias: 0.02 });
  const liftD = POSE0.get("lift|d");
  put("lift", [wx + 0.3, 1.21, 1.2], `<g transform="${planeY(1.21)}"><path data-k="lift" class="iso-shade" data-shade="${toneOf([0, 1, 0])}" d="${liftD}"/><path data-k="lift" class="iso-line" data-tone="hi" d="${liftD}"/></g>`, [shankShape("lift", 1.19, 1.23, WEIGH.tip0, WEIGH.hold0, 0.026, "gear")], { bias: 0.04 });
  // Reach rod along the outside of the running plate, from the cab front to the weighshaft's upper arm.
  const RF = FX([0, 1.4, wz + 0.3]);
  disc("reachrod", RF, -2.4, wx + 0.06, 0.018, { tone: "mid" }, { id: "reach", tr: T0("reach"), owner: "gear" });
  box("reachrod.guide", [-0.6, 1.35, 1.5], [-0.52, 1.43, wz + 0.28], { tone: "lo" }, { owner: "gear" });
}

// --- cylinder casting: cylinder and steam chest in one block, cut open on the near face
const CAST = { x0: 3.66, x1: 4.54, y0: 0.78, y1: 1.3, z0: 0.42, z1: 1.42, r: 0.1 };
const SEC = 1.06; // section plane, through the valve spindle
const WIN = { x0: 3.74, x1: 4.46, z0: 0.46, z1: 1.34 };
const VC = 4.08; // valve centre in the chest when the valve is at mid travel
const BORE = { x0: M.BORE_X[0], x1: M.BORE_X[1], z0: AZ_ - L.bore / 2, z1: AZ_ + L.bore / 2 };
const CHEST = { x0: 3.8, x1: 4.4, z0: 1.08, z1: 1.36 };
const PORTS = { rear: [VC - 0.1, VC - 0.065], ex: [VC - 0.035, VC + 0.035], front: [VC + 0.065, VC + 0.1] };
const PASS = {
  front: [[PORTS.front[0], CHEST.z0], [PORTS.front[1], CHEST.z0], [PORTS.front[1], 1.03], [BORE.x1, 0.985], [BORE.x1, BORE.z1], [BORE.x1 - 0.05, BORE.z1], [BORE.x1 - 0.05, 0.95], [PORTS.front[0], 0.995]],
  rear: [[PORTS.rear[1], CHEST.z0], [PORTS.rear[0], CHEST.z0], [PORTS.rear[0], 1.03], [BORE.x0, 0.985], [BORE.x0, BORE.z1], [BORE.x0 + 0.05, BORE.z1], [BORE.x0 + 0.05, 0.95], [PORTS.rear[1], 0.995]],
  ex: [[PORTS.ex[0], CHEST.z0], [PORTS.ex[1], CHEST.z0], [PORTS.ex[1], 0.985], [PORTS.ex[0], 0.985]],
};
{
  const poly = [];
  const rr = CAST.r;
  for (const [cy, cz, a0] of [[CAST.y1 - rr, CAST.z0 + rr, -Math.PI / 2], [CAST.y1 - rr, CAST.z1 - rr, 0], [CAST.y0 + rr, CAST.z1 - rr, Math.PI / 2], [CAST.y0 + rr, CAST.z0 + rr, Math.PI]])
    for (let i = 0; i <= 6; i++) poly.push([cy + rr * Math.cos(a0 + (i / 6) * (Math.PI / 2)), cz + rr * Math.sin(a0 + (i / 6) * (Math.PI / 2))]);
  const F = FX();
  const ps = (pts) => pts; // local (x, z) metre points in the section plane
  const face = (pts) => k.pathOf(pts.map(([x, z]) => at([x, CAST.y1, z])), true);
  const sect = (pts) => k.pathOf(pts.map(([x, z]) => at([x, SEC, z])), true);
  const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const winFace = rect(WIN.x0, WIN.x1, WIN.z0, WIN.z1);
  // Recess walls visible from here: the floor of the window and its rear wall.
  const walls = [
    { n: [0, 0, 1], q: [[WIN.x0, CAST.y1, WIN.z0], [WIN.x1, CAST.y1, WIN.z0], [WIN.x1, SEC, WIN.z0], [WIN.x0, SEC, WIN.z0]] },
    { n: [1, 0, 0], q: [[WIN.x0, CAST.y1, WIN.z0], [WIN.x0, CAST.y1, WIN.z1], [WIN.x0, SEC, WIN.z1], [WIN.x0, SEC, WIN.z0]] },
  ];
  const wallSvg = walls.map((w) => `<path class="iso-shade" data-shade="${Math.min(3, toneOf(w.n))}" d="${path3(w.q, true)}"/><path class="iso-line" data-tone="faint" d="${path3(w.q, true)}"/>`).join("");
  const local = (inner) => `<g transform="${planeY(SEC)}">${inner}</g>`;
  const tint = (id, pts) => `<path class="sl-steam" data-tint="${id}" d="${lpath(pts)}"/>`;
  const section = [
    `<path class="sl-cut" d="${lpath(rect(WIN.x0 - 0.1, WIN.x1 + 0.1, WIN.z0 - 0.1, WIN.z1 + 0.1))}"/>`,
    `<path class="sl-bore" d="${lpath(rect(BORE.x0, BORE.x1, BORE.z0, BORE.z1))}"/>`,
    ...["front", "rear", "ex"].map((p) => `<path class="sl-bore" d="${lpath(PASS[p])}"/>`),
    `<path class="sl-bore" d="${lpath(rect(CHEST.x0, CHEST.x1, CHEST.z0, CHEST.z1))}"/>`,
    tint("front", rect(BORE.x0, BORE.x1, BORE.z0, BORE.z1)),
    tint("rear", rect(BORE.x0, BORE.x1, BORE.z0, BORE.z1)),
    tint("frontport", PASS.front), tint("rearport", PASS.rear), tint("chest", rect(CHEST.x0, CHEST.x1, CHEST.z0, CHEST.z1)), tint("ex", PASS.ex),
    `<path class="sl-void" d="${lpath(rect(PORTS.ex[0] + 0.008, PORTS.ex[1] - 0.008, 0.985, 1.0))}"/>`,
    `<path class="iso-line" data-tone="mid" d="${lpath(rect(BORE.x0, BORE.x1, BORE.z0, BORE.z1))}${["front", "rear", "ex"].map((p) => lpath(PASS[p])).join("")}${lpath(rect(CHEST.x0, CHEST.x1, CHEST.z0, CHEST.z1))}"/>`,
    `<path class="iso-line" data-tone="faint" d="${lpath([[BORE.x0, AZ_], [BORE.x1, AZ_]], false)}"/>`,
  ].join("");
  // Piston and rod, sectioned, carried by the crosshead.
  const xp = X0 + L.pistonRod;
  const piston = rect(xp - L.pistonT / 2, xp + L.pistonT / 2, BORE.z0 + 0.002, BORE.z1 - 0.002);
  const rod = rect(BORE.x0 - 0.2, xp, AZ_ - 0.045, AZ_ + 0.045);
  const boreClip = sect(rect(BORE.x0, BORE.x1, BORE.z0, BORE.z1));
  const pistonSvg = `<clipPath id="sl-boreclip"><path d="${boreClip}"/></clipPath><g clip-path="url(#sl-boreclip)"><g data-k="xhead" transform="${T0("xhead")}">${local(`<path class="sl-move" d="${lpath(rod)}"/><path class="iso-line" data-tone="hi" d="${lpath(rod)}"/><path class="sl-move" data-lit d="${lpath(piston)}"/><path class="iso-line" data-tone="lit" d="${lpath(piston)}"/><path class="iso-line" data-tone="mid" d="${[-0.03, 0, 0.03].map((dx) => lpath([[xp + dx, BORE.z0 + 0.002], [xp + dx, BORE.z0 + 0.012]], false) + lpath([[xp + dx, BORE.z1 - 0.012], [xp + dx, BORE.z1 - 0.002]], false)).join("")}"/>`)}</g></g>`;
  // The D slide valve and its spindle, sectioned, carried by the valve crosshead.
  const vt = 1.17, vb = CHEST.z0;
  const dv = [[VC - 0.128, vb], [VC - 0.065, vb], [VC - 0.065, 1.135], [VC + 0.065, 1.135], [VC + 0.065, vb], [VC + 0.128, vb], [VC + 0.128, vt], [VC - 0.128, vt]];
  const spindle = rect(CAST.x0 - 0.3, VC + 0.15, L.spindleZ - 0.022, L.spindleZ + 0.022);
  const buckle = [...rect(VC - 0.15, VC - 0.13, vb + 0.01, L.spindleZ + 0.03)];
  const buckle2 = rect(VC + 0.13, VC + 0.15, vb + 0.01, L.spindleZ + 0.03);
  const chestClip = sect(rect(CAST.x0 - 0.01, CHEST.x1, CHEST.z0, CHEST.z1));
  const valveSvg = `<clipPath id="sl-chestclip"><path d="${chestClip}"/></clipPath><g clip-path="url(#sl-chestclip)"><g data-k="valve" transform="${T0("valve")}">${local(`<path class="sl-bore" d="${lpath(rect(VC - 0.065, VC + 0.065, vb, 1.135))}"/><path class="sl-steam" data-tint="valvecav" d="${lpath(rect(VC - 0.065, VC + 0.065, vb, 1.135))}"/><path class="sl-move" d="${lpath(spindle)}${lpath(buckle)}${lpath(buckle2)}"/><path class="iso-line" data-tone="hi" d="${lpath(spindle)}${lpath(buckle)}${lpath(buckle2)}"/><path class="sl-move" data-lit d="${lpath(dv)}"/><path class="iso-line" data-tone="lit" d="${lpath(dv)}"/>`)}</g></g>`;
  // The valve face, with its three ports, drawn over the valve's sliding line.
  const faceLine = local(`<path class="iso-line" data-tone="hi" d="${lpath([[CHEST.x0, CHEST.z0], [CHEST.x1, CHEST.z0]], false)}"/>`);
  const winClip = face(winFace);
  const inside = `<clipPath id="sl-winclip"><path d="${winClip}"/></clipPath><g clip-path="url(#sl-winclip)">${local(section)}${pistonSvg}${valveSvg}${wallSvg}</g>`;
  const frame = `<path class="iso-line" data-tone="mid" d="${winClip}"/>`;
  const castBolts = Dots([...[0.5, 0.9, 1.3].map((z) => at([CAST.x0 + 0.04, CAST.y1, z])), ...[0.5, 0.9, 1.3].map((z) => at([CAST.x1 - 0.04, CAST.y1, z]))], { size: 0.45, tone: "lo" });
  const shape = rec(A.prism(F, sc(poly), CAST.x0 * U, CAST.x1 * U, { name: "cylinder" }));
  put("cylinder", [(CAST.x0 + CAST.x1) / 2, (CAST.y0 + CAST.y1) / 2, (CAST.z0 + CAST.z1) / 2], S(prismPaths(F, sc(poly), CAST.x0 * U, CAST.x1 * U), { tone: "mid" }) + inside + frame + castBolts, [shape]);
  // Front cover with its bolt circle, rear cover and the glands.
  const CF = FX([0, 1.02, AZ_]);
  turned("cylinder.frontcover", CF, [[CAST.x1, 0.3], [CAST.x1 + 0.04, 0.3], [CAST.x1 + 0.04, 0.24], [CAST.x1 + 0.08, 0.22, 1], [CAST.x1 + 0.1, 0.14, 1], [CAST.x1 + 0.105, 0]], { tone: "hi" }, {
    extra: Dots(G.dotsOf(CF, (CAST.x1 + 0.04) * U, 0.27 * U, 12, P, { all: true }), { size: 0.5, tone: "lo" }),
  });
  turned("cylinder.rearcover", CF, [[CAST.x0 - 0.04, 0.24], [CAST.x0, 0.26], [CAST.x0, 0.3]], { tone: "mid" });
  disc("cylinder.gland", CF, 3.56, CAST.x0 - 0.04, 0.085, { tone: "mid" });
  disc("steamchest.gland", FX([0, SEC, L.spindleZ]), 3.58, CAST.x0, 0.055, { tone: "mid" });
  // Drain cocks under each end of the cylinder.
  for (const x of [3.78, 4.42]) disc(`draincock${x > 4 ? "F" : "R"}`, FZ([x, 1.12, 0]), 0.34, 0.42, 0.03, { tone: "mid" });
}

// --- running plate, buffer beam, buffers
box("runplate", [-3.95, -1.35, 1.475], [3.99, 1.35, 1.5], { tone: "mid" }, { r: 0.02, owner: "body" });
box("runplate.front", [4.21, -1.35, 1.475], [4.84, 1.35, 1.5], { tone: "mid" }, { r: 0.02, owner: "body" });
box("runplate.inner", [3.99, -1.35, 1.475], [4.21, 0.96, 1.5], { tone: "mid" }, { r: 0.005, owner: "body" });
box("runplate.edge", [3.99, 1.18, 1.475], [4.21, 1.35, 1.5], { tone: "mid" }, { r: 0.005, owner: "body" });
box("valance", [-3.95, 1.32, 1.38], [4.84, 1.35, 1.475], { tone: "mid" }, { owner: "body", extra: Dots([-3.5, -2, -0.5, 1, 2.5, 4].map((x) => at([x, 1.35, 1.43])), { size: 0.4, tone: "lo" }) });
box("bufferbeam", [4.72, -1.35, 0.86], [4.84, 1.35, 1.475], { tone: "hi" }, { bevel: 0.4, owner: "body" });
for (const by of [-0.87, 0.87]) {
  const F = FX([0, by, 1.04]);
  turned(`buffer${by > 0 ? "N" : "F"}.housing`, F, [[4.84, 0.18], [4.87, 0.18], [4.87, 0.11], [5.1, 0.1]], { tone: "mid" });
  disc(`buffer${by > 0 ? "N" : "F"}.ram`, F, 5.1, 5.3, 0.065, { tone: "hi" });
  turned(`buffer${by > 0 ? "N" : "F"}.head`, F, [[5.3, 0.2], [5.34, 0.21, 1], [5.36, 0.18, 1], [5.365, 0]], { tone: "hi" });
}
box("drawhook", [4.84, -0.05, 0.98], [5.2, 0.05, 1.08], { tone: "mid" });

// --- boiler
const SMOKEBOX = turned("smokebox", FX([0, 0, BZ]), [[3.72, 0.8], [4.6, 0.8], [4.6, 0.82], [4.68, 0.82], [4.68, 0.7]], { tone: "mid" }, { owner: "smokebox", extra: Dots(G.dotsOf(FX([0, 0, BZ]), 4.68 * U, 0.76 * U, 20, P, { fade: [0.04, 0.42] }), { size: 0.45, tone: "lo" }) });
{
  const arc = Array.from({ length: 13 }, (_, i) => {
    const y = 0.62 - (1.24 * i) / 12;
    return [y, BZ - Math.sqrt(0.8 * 0.8 - y * y)];
  });
  prism("saddle", FX(), [[-0.62, 1.5], [0.62, 1.5], ...arc], 3.72, 4.62, { tone: "lo" }, { owner: "smokebox", bias: -6 });
}
// Barrel, cut open on the near side between the firebox and the dome: water, tubes and steam in section.
const WL = 2.82; // water level, 200 mm over the firebox crown
const BWIN = { x0: -0.55, x1: 2.45, a0: 0.09, a1: 2.15, rOut: 0.74, rIn: 0.67 };
const TUBES = [2.0, 2.12, 2.24, 2.36, 2.48];
{
  const ring = (r) => {
    const pts = [];
    const xs = Array.from({ length: 13 }, (_, i) => BWIN.x0 + ((BWIN.x1 - BWIN.x0) * i) / 12);
    const pt = (x, a) => [x, r * Math.sin(a), BZ + r * Math.cos(a)];
    for (const x of xs) pts.push(pt(x, BWIN.a0));
    for (let i = 1; i <= 16; i++) pts.push(pt(BWIN.x1, BWIN.a0 + ((BWIN.a1 - BWIN.a0) * i) / 16));
    for (const x of [...xs].reverse()) pts.push(pt(x, BWIN.a1));
    for (let i = 15; i >= 1; i--) pts.push(pt(BWIN.x0, BWIN.a0 + ((BWIN.a1 - BWIN.a0) * i) / 16));
    return pts;
  };
  const outer = path3(ring(BWIN.rOut), true);
  const inner = path3(ring(BWIN.rIn), true);
  const xa = BWIN.x0 - 0.4, xb = BWIN.x1 + 0.4;
  const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const top = BZ + BWIN.rIn, bot = BZ - BWIN.rIn;
  const sect = [
    `<path class="sl-steam" data-tint="boiler" d="${lpath(rect(xa, xb, WL, top))}"/>`,
    `<path class="sl-water" d="${lpath(rect(xa, xb, bot, WL))}"/>`,
    ...TUBES.map((z) => `<path class="sl-gas" data-tint="tubes" d="${lpath(rect(xa, xb, z - 0.024, z + 0.024))}"/>`),
    `<path class="iso-line" data-tone="mid" d="${TUBES.map((z) => lpath([[xa, z - 0.024], [xb, z - 0.024]], false) + lpath([[xa, z + 0.024], [xb, z + 0.024]], false)).join("")}"/>`,
    `<path class="iso-line" data-tone="hi" d="${lpath([[xa, WL], [xb, WL]], false)}"/>`,
    `<path class="iso-line" data-tone="hi" d="${lpath([[xa, 3.12], [xb, 3.12]], false)}"/>`,
    ...[0.15, 1.2].map((x) => `<path class="iso-line" data-tone="mid" d="${lpath([[x, 3.12], [x, top]], false)}"/>`),
  ].join("");
  // The water surface, seen from above between the section and the cut.
  const yw = Math.sqrt(BWIN.rIn ** 2 - (WL - BZ) ** 2);
  const surf = path3([[xa, 0, WL], [xb, 0, WL], [xb, yw, WL], [xa, yw, WL]], true);
  const ripples = [0.18, 0.34, 0.5].map((y) => path3([[xa, y, WL], [xb, y, WL]])).join("");
  const win = `<clipPath id="sl-bwin"><path d="${inner}"/></clipPath><g clip-path="url(#sl-bwin)"><g transform="${planeY(0)}">${sect}</g><path class="sl-water-top" d="${surf}"/><path class="iso-line" data-tone="faint" d="${ripples}"/></g>` +
    `<path class="sl-cut" fill-rule="evenodd" d="${outer}${inner}"/><path class="iso-line" data-tone="mid" d="${outer}"/><path class="iso-line" data-tone="lo" d="${inner}"/>`;
  BARREL = turned("barrel", FX([0, 0, BZ]), [[-0.95, 0.74], [-0.78, 0.74], [-0.78, 0.75], [-0.72, 0.75], [-0.72, 0.74], [2.62, 0.74], [2.62, 0.75], [2.68, 0.75], [2.68, 0.74], [3.72, 0.74]], { tone: "mid" }, { extra: win });
}
{
  const F = FR([4.17, 0, BZ], [0, 0, 1], [0, 1, 0], [1, 0, 0]);
  const a = 0.36;
  const s1 = 0.86;
  const pad = G.saddleOf(F, a * U, (angle) => G.saddleStart(0.8 * U, a * U, angle), s1 * U, P);
  put("chimney.base", [4.17, 0, BZ + 0.83], S(pad, { tone: "mid" }), [rec(A.disc(F, 0.6 * U, s1 * U, a * U, { name: "chimney.base", seated: true, cut: SMOKEBOX }))], { bias: 0.05 });
  turned("chimney", F, [[s1, 0.36], [s1 + 0.04, 0.33, 1], [s1 + 0.1, 0.27, 1], [s1 + 0.18, 0.245, 1], [s1 + 0.26, 0.238], [1.27, 0.232], [1.28, 0.26], [1.36, 0.27, 1], [1.4, 0.25, 1], [1.4, 0.19]], { tone: "mid" }, {
    extra: `<path class="sl-void" d="${G.circleOf(F, 1.4 * U, 0.19 * U, P, 48)}"/>`,
  });
}
{
  const F = FR([2.95, 0, BZ], [0, 0, 1], [0, 1, 0], [1, 0, 0]);
  const a = 0.4;
  const pad = G.saddleOf(F, a * U, (angle) => G.saddleStart(0.74 * U, a * U, angle), 0.82 * U, P);
  put("dome.base", [2.95, 0, BZ + 0.78], S(pad, { tone: "mid" }), [rec(A.disc(F, 0.55 * U, 0.82 * U, a * U, { name: "dome.base", seated: true, cut: BARREL }))], { bias: 0.05 });
  turned("dome", F, [[0.82, 0.4], [0.86, 0.395, 1], [0.97, 0.37, 1], [1.07, 0.31, 1], [1.15, 0.2, 1], [1.19, 0.08, 1], [1.2, 0]], { tone: "hi" });
}
// Firebox wrapper (round top), between the barrel and the cab, with a window into the fire.
const FBX = [-3.4, -0.95];
const FIRE = { x0: -3.3, x1: -1.0, y: 0.58, grate: 1.55, crown: 2.62 };
const FWIN = { x0: -2.32, x1: -1.04, z0: 1.82, z1: 2.53, y: 0.7 };
{
  const poly = [[-0.7, 1.5], [0.7, 1.5], ...arcPts(0, BZ, 0.7, 0, Math.PI, 18).slice(1, -1).map(([y, z]) => [y, z]), [-0.7, BZ]];
  const rect3 = (y, x0, x1, z0, z1) => [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]];
  const winPts = rect3(FWIN.y, FWIN.x0, FWIN.x1, FWIN.z0, FWIN.z1);
  const clip = path3(winPts, true);
  // Inside: the far firebox wall with its stay heads, the grate and the fire, the brick arch.
  const far = path3(rect3(-FIRE.y, FIRE.x0, FIRE.x1, FIRE.grate, FIRE.crown), true);
  const stays = Dots(Array.from({ length: 6 }, (_, i) => Array.from({ length: 12 }, (_, j) => at([FIRE.x0 + 0.12 + j * 0.18, -FIRE.y, FIRE.grate + 0.12 + i * 0.17]))).flat(), { size: 0.45, tone: "lo" });
  const grate = path3([[FIRE.x0, -FIRE.y, FIRE.grate], [FIRE.x1, -FIRE.y, FIRE.grate], [FIRE.x1, FIRE.y, FIRE.grate], [FIRE.x0, FIRE.y, FIRE.grate]], true);
  const bed = [];
  for (let i = 0; i <= 18; i++) {
    const x = FIRE.x0 + ((FIRE.x1 - FIRE.x0) * i) / 18;
    bed.push([x, -FIRE.y, FIRE.grate + 0.1 + 0.05 * Math.sin(i * 1.7)]);
  }
  const bedFront = bed.map(([x, , z]) => [x, FIRE.y, z]).reverse();
  const bedTop = path3([...bed, ...bedFront], true);
  const coals = Dots(Array.from({ length: 90 }, (_, i) => {
    const u = ((i * 37) % 89) / 89, v = ((i * 53) % 83) / 83;
    return at([FIRE.x0 + 0.05 + u * 2.2, -FIRE.y + 0.05 + v * 1.06, FIRE.grate + 0.12 + 0.04 * Math.sin(i)]);
  }), { size: 0.8, tone: "hi" });
  const arch = (y) => [[-1.0, y, 1.98], [-1.95, y, 2.26]];
  const archTop = path3([...arch(-FIRE.y).map(([x, y, z]) => [x, y, z + 0.08]), ...arch(FIRE.y).reverse().map(([x, y, z]) => [x, y, z + 0.08])], true);
  const archEdge = path3([[-1.95, -FIRE.y, 2.26], [-1.95, FIRE.y, 2.26], [-1.95, FIRE.y, 2.34], [-1.95, -FIRE.y, 2.34]], true);
  // Flames: tongues from the bed, bending forward under the arch toward the tubes.
  const tongue = (x, h, lean, w) => {
    const base = at([x, 0, FIRE.grate + 0.12]);
    const tip = at([x + lean, 0, FIRE.grate + 0.12 + h]);
    const l = at([x - w, 0.1, FIRE.grate + 0.12]), r = at([x + w, -0.1, FIRE.grate + 0.12]);
    const c1 = at([x - w * 0.6 + lean * 0.3, 0, FIRE.grate + 0.12 + h * 0.55]);
    const c2 = at([x + w * 0.7 + lean * 0.6, 0, FIRE.grate + 0.12 + h * 0.6]);
    const p = (q) => `${f2(q[0])} ${f2(q[1])}`;
    return `M${p(l)}Q${p(c1)} ${p(tip)}Q${p(c2)} ${p(r)}Q${p(base)} ${p(l)}Z`;
  };
  const flames = [[-2.9, 0.5, 0.15, 0.16], [-2.55, 0.62, 0.3, 0.2], [-2.2, 0.5, 0.45, 0.2], [-1.85, 0.36, 0.5, 0.18], [-1.55, 0.26, 0.4, 0.15], [-2.7, 0.35, 0.2, 0.12], [-2.0, 0.3, 0.35, 0.14]];
  const fireSvg = `<g class="sl-fire" data-fire>${flames.map(([x, h, lean, w], i) => `<path class="sl-flame" data-flame="${i}" d="${tongue(x, h, lean, w)}"/>`).join("")}</g>`;
  const walls = [
    { n: [0, 0, 1], q: [[FWIN.x0, FWIN.y, FWIN.z0], [FWIN.x1, FWIN.y, FWIN.z0], [FWIN.x1, FIRE.y, FWIN.z0], [FWIN.x0, FIRE.y, FWIN.z0]] },
    { n: [1, 0, 0], q: [[FWIN.x0, FWIN.y, FWIN.z0], [FWIN.x0, FWIN.y, FWIN.z1], [FWIN.x0, FIRE.y, FWIN.z1], [FWIN.x0, FIRE.y, FWIN.z0]] },
  ];
  const water = walls.map((w) => `<path class="sl-water" d="${path3(w.q, true)}"/><path class="iso-line" data-tone="faint" d="${path3(w.q, true)}"/>`).join("");
  const inside = `<clipPath id="sl-fwin"><path d="${clip}"/></clipPath><g clip-path="url(#sl-fwin)" class="sl-cavity"><path class="sl-fbwall" d="${far}"/>${stays}<path class="sl-fbwall" data-floor d="${grate}"/><path class="sl-bed" data-bed d="${bedTop}"/>${coals}${fireSvg}<path class="iso-shade" data-shade="3" d="${archTop}"/><path class="iso-shade" data-shade="1" d="${archEdge}"/><path class="iso-line" data-tone="lo" d="${archTop}${archEdge}"/><path class="sl-glow" data-glow d="${far}"/>${water}</g><path class="iso-line" data-tone="mid" d="${clip}"/>`;
  // The firebox passes through the cab front: the part ahead of the plate and the part inside the cab.
  FIREBOX = prism("firebox", FX(), poly, -2.4, FBX[1], { tone: "mid" }, {
    owner: "boiler",
    extra: Dots(Array.from({ length: 4 }, (_, i) => [-0.98, -1.05, -2.33].map((x) => at([x, 0.7, 1.62 + i * 0.25]))).flat(), { size: 0.4, tone: "lo" }) + inside,
  });
  prism("firebox.rear", FX(), poly, FBX[0], -2.44, { tone: "lo" }, { owner: "boiler" });
}
// Safety valves and whistle on the firebox top.
{
  const F = FR([-1.6, 0, BZ], [0, 0, 1], [0, 1, 0], [1, 0, 0]);
  const pad = G.saddleOf(F, 0.16 * U, (angle) => G.saddleStart(0.7 * U, 0.16 * U, angle), 0.76 * U, P);
  put("safety.base", [-1.6, 0, BZ + 0.73], S(pad, { tone: "mid" }), [rec(A.disc(F, 0.6 * U, 0.76 * U, 0.16 * U, { name: "safety.base", seated: true, owner: "boiler", cut: FIREBOX }))], { bias: 0.05 });
  for (const dx of [-0.07, 0.07]) turned(`safety${dx > 0 ? "B" : "A"}`, FZ([-1.6 + dx, 0, 0]), [[3.31, 0.055], [3.52, 0.055], [3.52, 0.075], [3.56, 0.07, 1], [3.58, 0]], { tone: "hi" });
  turned("whistle", FZ([-2.2, 0.2, 0]), [[3.232, 0.04], [3.3, 0.035], [3.3, 0.06], [3.48, 0.06], [3.48, 0.07], [3.52, 0.05, 1], [3.54, 0]], { tone: "hi" });
}

// --- cab
{
  const front = [[-1.32, 1.5], [1.32, 1.5], [1.32, 3.3], [-1.32, 3.3]];
  prism("cab.front", FX(), front, -2.44, -2.4, { tone: "mid" }, { owner: "cab",
    extra: `<g transform="${planeX(-2.4)}">${[-0.95, 0.95].map((y) => `<path class="sl-glass" d="${lpath(arcPts(y, 3.05, 0.2, 0, Math.PI * 2, 24))}"/><path class="iso-line" data-tone="mid" d="${lpath(arcPts(y, 3.05, 0.2, 0, Math.PI * 2, 24))}"/>`).join("")}</g>`,
  });
  const side = [[-2.4, 1.5], [-2.4, 3.3], [-3.95, 3.3], [-3.95, 2.62], [-3.12, 2.62], [-3.02, 2.52], [-3.02, 1.5]];
  prism("cab.far", FY(), side, -1.32, -1.28, { tone: "lo" }, { owner: "cab" });
  // Reversing lever and its notched quadrant, seen through the cab doorway.
  {
    const [lx, lz] = REVERSER;
    const lever = lpath([[lx - 0.025, lz], [lx - 0.015, lz + 0.92], [lx + 0.015, lz + 0.92], [lx + 0.025, lz]]);
    const quad = lpath([...arcPts(lx, lz, 0.62, Math.PI / 2 - 0.4, Math.PI / 2 + 0.4, 12), ...arcPts(lx, lz, 0.56, Math.PI / 2 + 0.4, Math.PI / 2 - 0.4, 12)]);
    box("cab.quadrant.post", [lx - 0.02, 1.05, lz], [lx + 0.02, 1.07, lz + 0.58], { tone: "lo" }, { owner: "cab" });
    put("cab.quadrant", [lx, 1.06, lz + 0.6], `<g transform="${planeY(1.06)}"><path class="iso-shade" data-shade="2" d="${quad}"/><path class="iso-line" data-tone="mid" d="${quad}"/></g>`, [rec(A.box(w3([lx - 0.3, 1.055, lz + 0.5]), w3([lx + 0.3, 1.065, lz + 0.64]), { name: "cab.quadrant", owner: "cab" }))]);
    put("cab.revlever", [lx, 1.1, lz + 0.45], `<g transform="${planeY(1.1)}"><g data-k="revlever" transform="${T0("revlever")}"><path class="iso-top" d="${lever}"/><path class="iso-line" data-tone="hi" d="${lever}"/><circle class="sl-knob" cx="${f2(lx * U)}" cy="${f2((lz + 0.92) * U)}" r="${f2(0.035 * U)}"/></g></g>`, [rec(A.box(w3([lx - 0.3, 1.09, lz]), w3([lx + 0.3, 1.11, lz + 0.95]), { name: "cab.revlever", owner: "cab" }))]);
  }
  prism("cab.near", FY(), side, 1.28, 1.32, { tone: "mid" }, { owner: "cab",
    extra: `<g transform="${planeY(1.32)}"><path class="sl-glass" d="${lpath(arcPts(-2.72, 3.0, 0.16, 0, Math.PI * 2, 20))}"/><path class="iso-line" data-tone="mid" d="${lpath(arcPts(-2.72, 3.0, 0.16, 0, Math.PI * 2, 20))}"/><path class="iso-line" data-tone="faint" d="${lpath([[-3.95, 3.22], [-2.4, 3.22]], false)}"/></g>`,
  });
  const roof = [[-1.42, 3.3], [1.42, 3.3], [1.42, 3.34], [1.0, 3.56], [0.4, 3.65], [-0.4, 3.65], [-1.0, 3.56], [-1.42, 3.34]];
  prism("cab.roof", FX(), roof, -4.05, -2.3, { tone: "hi" }, { owner: "cab", extra: Ln(path3([[-4.05, 1.0, 3.565], [-2.3, 1.0, 3.565]]), { tone: "faint" }) });
  for (const x of [-2.98]) {
    const nm = "cab.handrail";
    for (const z of [1.65, 2.45]) box(`${nm}.knob${z > 2 ? 1 : 0}`, [x - 0.015, 1.32, z - 0.015], [x + 0.015, 1.395, z + 0.015], { tone: "mid" }, { owner: "cab" });
    pipe(nm, [[x, 1.38, 1.665], [x, 1.38, 2.435]], 0.014, { bend: 2, tone: "hi", ends: [false, false] });
  }
}

// --- details: sandbox and sand pipe, lamps, lubricator, injector and clack valve, steps, smokebox door
{
  // Sandbox on the running plate ahead of the leading wheel; its pipe drops in front of the wheel to a trap.
  box("sandbox", [2.5, 0.92, 1.5], [2.84, 1.22, 1.74], { tone: "mid" }, { r: 0.03, steps: 3, bevel: 0.4 });
  turned("sandbox.lid", FZ([2.67, 1.07, 0]), [[1.74, 0.07], [1.77, 0.07], [1.77, 0.05], [1.79, 0]], { tone: "hi" });
  box("sandtrap", [2.84, 0.7, 0.3], [2.93, 0.82, 0.42], { tone: "mid" }, { owner: "sand" });
  box("sandtrap.hanger", [2.86, 0.63, 0.42], [2.91, 0.7, 0.62], { tone: "lo" }, { owner: "sand" });
  pipe("sandpipe", [[2.885, 0.76, 1.475], [2.885, 0.76, 0.42]], 0.02, { bend: 2, tone: "mid", ends: [false, false] });
  // Mechanical lubricator, and its oil pipe down to the steam chest.
  box("lubricator", [3.05, 0.95, 1.5], [3.38, 1.2, 1.72], { tone: "hi" }, { r: 0.02, bevel: 0.4, extra: Dots([at([3.12, 1.2, 1.66]), at([3.31, 1.2, 1.66])], { size: 0.45, tone: "lo" }) });
  // Lamps on the buffer beam.
  for (const ly of [-0.55, 0.55]) {
    box(`lamp${ly > 0 ? "N" : "F"}`, [4.72, ly - 0.08, 1.5], [4.84, ly + 0.08, 1.7], { tone: "hi" }, { r: 0.015, bevel: 0.3 });
    turned(`lamp${ly > 0 ? "N" : "F"}.lens`, FX([0, ly, 1.6]), [[4.84, 0.06], [4.86, 0.06], [4.86, 0.045], [4.865, 0]], { tone: "hi" }, { extra: Ln(G.circleOf(FX([0, ly, 1.6]), 4.866 * U, 0.03 * U, P, 24), { tone: "faint" }) });
    box(`lamp${ly > 0 ? "N" : "F"}.cap`, [4.74, ly - 0.06, 1.7], [4.82, ly + 0.06, 1.74], { tone: "mid" });
  }
  // Cab steps and tender steps.
  for (const [x0, x1, top, y0, name] of [[-3.66, -3.36, 1.38, 1.33, "cabstep"], [-4.95, -4.68, 1.18, 1.29, "tstep"]]) {
    box(`${name}.hangerA`, [x0, y0, 0.56], [x0 + 0.03, y0 + 0.03, top], { tone: "mid" }, { owner: name });
    box(`${name}.hangerB`, [x1 - 0.03, y0, 0.56], [x1, y0 + 0.03, top], { tone: "mid" }, { owner: name });
    box(`${name}.tread1`, [x0, y0 - 0.11, 0.56], [x1, y0 + 0.03, 0.59], { tone: "hi" }, { owner: name });
    box(`${name}.tread2`, [x0, y0 - 0.08, 0.95], [x1, y0 + 0.03, 0.98], { tone: "hi" }, { owner: name });
  }
  // Smokebox door: hinge straps across the dished door and the central dart.
  const doorX = (rho) => {
    const prof = [[0, 4.775], [0.26, 4.77], [0.48, 4.755], [0.62, 4.735], [0.68, 4.71]];
    for (let i = 1; i < prof.length; i++) if (rho <= prof[i][0]) return prof[i - 1][1] + ((prof[i][1] - prof[i - 1][1]) * (rho - prof[i - 1][0])) / (prof[i][0] - prof[i - 1][0]);
    return 4.71;
  };
  const strap = (dz) => {
    const pts = [];
    const reach = Math.sqrt(0.68 * 0.68 - dz * dz);
    for (let i = 0; i <= 24; i++) {
      const y = reach - (2 * reach * i) / 24;
      pts.push([doorX(Math.hypot(y, dz)) + 0.004, y, BZ + dz]);
    }
    return path3(pts);
  };
  turned("smokebox.door", FX([0, 0, BZ]), [[4.68, 0.68], [4.71, 0.68, 1], [4.735, 0.62, 1], [4.755, 0.48, 1], [4.77, 0.26, 1], [4.775, 0]], { tone: "hi" }, {
    owner: "smokebox",
    extra: Ln(strap(0.22) + strap(-0.22), { tone: "mid" }) + Dots([at([doorX(0.64) + 0.01, 0.64, BZ + 0.22]), at([doorX(0.64) + 0.01, 0.64, BZ - 0.22])], { size: 0.8, tone: "mid" }),
  });
  disc("smokebox.dart", FX([0, 0, BZ]), 4.775, 4.81, 0.05, { tone: "hi" }, { bias: 0.35, owner: "smokebox" });
  box("smokebox.handle", [4.81, -0.1, BZ - 0.015], [4.83, 0.1, BZ + 0.015], { tone: "hi" }, { bias: 0.4, owner: "smokebox" });
}

// Outside steam pipe: from the smokebox down through the running plate to the steam chest.
{
  const a = 2.0, n = [0, Math.sin(a), Math.cos(a)];
  // A saddle pad on the smokebox, so the pipe's flange sits flat.
  const PF = FR([4.1, 0, BZ], n, [0, Math.cos(a), -Math.sin(a)], [1, 0, 0]);
  const padR = 0.14, padTop = 0.84;
  put("steampipe.pad", [4.1, 0.82 * n[1], BZ + 0.82 * n[2]], S(G.saddleOf(PF, padR * U, (angle) => G.saddleStart(0.8 * U, padR * U, angle), padTop * U, P), { tone: "mid" }), [rec(A.disc(PF, 0.7 * U, padTop * U, padR * U, { name: "steampipe.pad", seated: true, cut: SMOKEBOX, owner: "smokebox" }))], { bias: 0.04 });
  const p0 = [4.1, padTop * n[1], BZ + padTop * n[2]];
  pipe("steampipe", [p0, G.add3(p0, G.mul3(n, 0.16)), [4.1, 1.07, 1.75], [4.1, 1.07, 1.42]], 0.07, { flanges: [true, true], bend: 3 });
}

// --- tender
const TX = [-10.35, -4.45];
box("tender.plate", [TX[0], -1.32, 1.3], [TX[1], 1.32, 1.36], { tone: "mid" }, { owner: "tender" });
box("tender.valance", [TX[0], 1.29, 1.18], [TX[1], 1.32, 1.3], { tone: "mid" }, { owner: "tender" });
{
  // Outside frames, shallow above the axleboxes, with horn guides hanging down.
  const poly = [[TX[0] + 0.1, 1.3], [TX[1] - 0.1, 1.3], [TX[1] - 0.1, 0.82], [TX[0] + 0.1, 0.82]];
  prism("tender.frame.near", FY(), poly, 1.05, 1.09, { tone: "mid" }, { owner: "tender", extra: Dots(Array.from({ length: 12 }, (_, i) => at([TX[0] + 0.4 + i * 0.47, 1.09, 1.12])), { size: 0.4, tone: "lo" }) });
  TENDER_AXLES.forEach((ax, i) => {
    wheel(`twheel${i}.far`, ax, TENDER_R, TENDER_R, -1, i, { count: 10, crank: false, tender: true });
    wheel(`twheel${i}`, ax, TENDER_R, TENDER_R, 1, i, { count: 10, crank: false, tender: true });
    disc(`taxle${i}`, FY([ax, 0, TENDER_R]), 0.85, 1.09, 0.06, { tone: "lo" }, { owner: "tender" });
    box(`thorn${i}.a`, [ax - 0.19, 1.09, 0.36], [ax - 0.15, 1.13, 0.9], { tone: "lo" }, { owner: "tender" });
    box(`thorn${i}.b`, [ax + 0.15, 1.09, 0.36], [ax + 0.19, 1.13, 0.9], { tone: "lo" }, { owner: "tender" });
    box(`taxlebox${i}`, [ax - 0.15, 1.09, 0.38], [ax + 0.15, 1.17, 0.64], { tone: "mid" }, { owner: "tender", bevel: 0.4, extra: Dots([at([ax, 1.17, 0.58])], { size: 0.5, tone: "lo" }) });
    box(`tspring${i}`, [ax - 0.46, 1.1, 0.66], [ax + 0.46, 1.16, 0.76], { tone: "lo" }, { owner: "tender", extra: Ln([0.69, 0.72].map((z) => path3([[ax - 0.46, 1.16, z], [ax + 0.46, 1.16, z]])).join(""), { tone: "faint" }) });
    
  });
  box("tender.tank", [TX[0] + 0.05, -1.3, 1.36], [-5.4, 1.3, 2.9], { tone: "mid" }, {
    r: 0.08, steps: 4, bevel: 0.6,
    inner: Ln(k.sideSeam({ x: (TX[0] + 0.05) * U, y: -1.3 * U, w: (-5.4 - TX[0] - 0.05) * U, d: 2.6 * U, r: 0.08 * U }, 1.5 * U, P, 4), { tone: "faint" }),
    extra: `<g transform="${planeY(1.3)}"><path class="iso-line" data-tone="lo" d="${lpath([[TX[0] + 0.35, 1.68], [-5.75, 1.68], [-5.75, 2.62], [TX[0] + 0.35, 2.62]])}"/></g>`,
  });
  box("tender.front", [-5.4, -1.3, 1.36], [-4.85, 1.3, 2.25], { tone: "mid" }, { r: 0.05, steps: 3, bevel: 0.5 });
  for (const ty of [-1.0, 1.0]) box(`tender.toolbox${ty > 0 ? "N" : "F"}`, [-5.38, ty - 0.25, 2.25], [-4.9, ty + 0.25, 2.55], { tone: "hi" }, { bevel: 0.4 });
  // Coal heaped in the bunker, behind a flared rim.
  const coal = [[-7.2, -1.18], [-5.45, -1.18], [-5.45, 1.18], [-7.2, 1.18]];
  box("tender.flare", [-7.25, 1.28, 2.9], [-5.4, 1.34, 3.08], { tone: "hi" });
  put("tender.coal", [-6.3, 0, 3.05], (() => {
    const pts = [[-7.15, -1.15, 2.92], [-5.5, -1.15, 2.95], [-5.5, 1.15, 2.95], [-7.15, 1.15, 2.92], [-6.4, 0.2, 3.32], [-6.0, -0.3, 3.3]];
    const hull = G.hullOf(pts.map(at));
    const lumps = Array.from({ length: 70 }, (_, i) => {
      const u = ((i * 41) % 67) / 67, v = ((i * 29) % 61) / 61;
      const x = -7.1 + u * 1.55, y = -1.1 + v * 2.2;
      const z = 2.95 + 0.33 * Math.max(0, 1 - Math.hypot((x + 6.2) / 0.95, y / 1.25));
      return at([x, y, z]);
    });
    return `<path class="sl-coal" d="${k.pathOf(hull, true)}"/><path class="iso-line" data-tone="mid" d="${k.pathOf(hull, true)}"/>${Dots(lumps, { size: 0.7, tone: "mid" })}`;
  })(), [rec(A.box(w3([-7.15, -1.15, 2.9]), w3([-5.5, 1.15, 3.3]), { name: "tender.coal" }))], { bias: 0.1 });
  turned("tender.filler", FZ([-9.5, 0.3, 0]), [[2.9, 0.24], [2.98, 0.24], [2.98, 0.2], [3.02, 0.2, 1], [3.04, 0]], { tone: "hi" });
  for (const by of [-0.87, 0.87]) {
    const F = FX([0, by, 1.0]);
    turned(`tbuffer${by > 0 ? "N" : "F"}`, F, [[TX[0] - 0.55, 0.0], [TX[0] - 0.55, 0.2], [TX[0] - 0.52, 0.21, 1], [TX[0] - 0.5, 0.06], [TX[0] - 0.3, 0.065], [TX[0] - 0.3, 0.1], [TX[0] - 0.03, 0.11], [TX[0] - 0.03, 0.17], [TX[0], 0.17]], { tone: "mid" }, { owner: "tender" });
  }
  box("tender.beam", [TX[0] - 0.03, -1.32, 0.8], [TX[0] + 0.08, 1.32, 1.3], { tone: "hi" }, { owner: "tender" });
  for (const [x, top] of [[-4.95, 2.15], [TX[0] + 0.14, 2.75]]) {
    const nm = `tender.handrail${x > -6 ? "A" : "B"}`;
    for (const z of [1.5, top]) box(`${nm}.knob${z > 2 ? 1 : 0}`, [x - 0.015, 1.3, z - 0.015], [x + 0.015, 1.375, z + 0.015], { tone: "mid" }, { owner: "tender" });
    pipe(nm, [[x, 1.36, 1.515], [x, 1.36, top - 0.015]], 0.014, { bend: 2, tone: "hi", ends: [false, false] });
  }
}
box("dragbeam", [-3.95, -0.6, 1.0], [-3.85, 0.6, 1.475], { tone: "lo" }, { owner: "coupling" });
box("drawbar", [-4.5, -0.06, 1.24], [-3.9, 0.06, 1.3], { tone: "mid" }, { owner: "coupling" });
box("fallplate", [-4.5, -0.6, 1.5], [-3.95, 0.6, 1.515], { tone: "lo" });

// =====================================================================================
// Settle the painter's order and write the page.
A.settle(R, P);
R.items.sort((a, b) => a.key - b.key);
const groups = R.items.map((item) => `<g class="it" data-name="${item.name}">${item.svg}</g>`);

const LABEL_TEXT = "A small British 0-6-0 goods engine and its tender on a length of track on a display plinth. The near-side motion is shown in full: six coupled wheels with coupling and connecting rods, the crosshead on its slide bars, and Walschaerts valve gear with its return crank, eccentric rod, expansion link, radius rod and combination lever.";
const svg = k.figureSvg({ width: W, height: H, label: LABEL_TEXT, body: [`<defs><linearGradient id="sl-flamegrad" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff4c8" stop-opacity=".95"/><stop offset=".3" stop-color="#ffc04a" stop-opacity=".92"/><stop offset=".7" stop-color="#f26a1c" stop-opacity=".7"/><stop offset="1" stop-color="#c8321a" stop-opacity="0"/></linearGradient></defs>`, `<g id="sl-scene">`, ...back, `<g class="sl-engine">${groups.join("")}</g>`, `</g>`] });

// Fig 2: the same drawing, magnified on the cylinder and the front of the valve gear.
const ZOOM = (() => {
  const pts = [2.55, 4.72].flatMap((x) => [0.62, 1.36].flatMap((y) => [0.3, 1.52].map((z) => at([x, y, z]))));
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const h = y1 - y0, w = Math.max(x1 - x0, h * 2.0);
  const cx = (x0 + x1) / 2;
  return [cx - w / 2, y0 - h * 0.04, w, h * 1.08].map(f2);
})();
const zoomSvg = `<svg xmlns="http://www.w3.org/2000/svg" class="iso-svg sl-zoom" style="--anatomy-weight:${f2(0.85 * ZOOM[2] / W)}px" viewBox="${ZOOM.join(" ")}" role="img" aria-label="The near-side cylinder and steam chest cut open, magnified: the piston in its bore, the slide valve over its three ports, the crosshead and the front of the valve gear."><use href="#sl-scene"/></svg>`;
const DATA = {
  P, U, W, H,
  bed: BED, sleeper: SLEEPER, sleepers: SLEEPERS, tenderAxles: TENDER_AXLES, tenderR: TENDER_R,
  weighshaft: WEIGH, lever: REVERSER, regulator: REGULATOR, gear0: GEAR0,
  camera: glCamera(P),
  bore: BORE, sec: SEC, pistonT: L.pistonT,
  lip: 3.95 * U, chimney: 4.17 * U, chimneyR: 0.19 * U,
};
const CSS = readFileSync(join(HERE, "steam.css"), "utf8");
const strip = (file) => readFileSync(join(HERE, file), "utf8").replace(/^export /gm, "");
const LIVE = readFileSync(join(HERE, "live.js"), "utf8").replace("__DATA__", JSON.stringify(DATA));
const body =
  `<style>${CSS}</style>` +
  k.plateHtml({
    fig: "Fig 1",
    title: "Steam locomotive",
    hint: "drag ← → reverser · tap or space regulator",
    readout: "standing",
    keys: [
      { mark: "lit", label: "Crosshead, piston rod and piston: where the steam's push enters the rods" },
      { mark: "raised", label: "Walschaerts valve gear: return crank, eccentric rod, expansion link, radius rod, combination lever" },
      { mark: "flat", label: "Cut open: firebox, boiler barrel, cylinder and steam chest. Orange is steam, stronger with pressure; blue is water" },
    ],
    caption: "A small British 0-6-0 goods engine and its tender on a rolling length of track. Coal burns on the grate in the firebox, and its hot gases pass forward through the fire tubes, boiling the water around them. Steam collects above the water at 12 bar (175 psi), and the regulator lets it down the outside steam pipe to the steam chest. There the slide valve, worked by the Walschaerts valve gear, admits it to each end of the 457 × 610 mm (18 × 24 in) cylinder in turn. The piston pushes the crosshead, the connecting rod turns the 1.40 m driving wheels, and the coupling rods turn the other four. Spent steam goes up the chimney, four beats to every turn of the wheels, and each blast draws air up through the fire. Drag to move the reverser: notching it up toward the middle cuts the steam off earlier in each stroke, so each cylinderful expands and does more work, and moving it past the middle runs the engine backwards. The tractive effort in the readout is worked out from the model's own steam cycle, at 85% mechanical efficiency.",
    body: `<div class="iso-stage sl-stage" tabindex="0" role="group" aria-label="Steam locomotive. Drag left or right, or use the arrow keys, to move the reverser between back gear and full forward gear. Tap, or press Space, to open and shut the regulator.">${svg}<canvas class="sl-gl" aria-hidden="true"></canvas><span class="sl-sr" role="status" aria-live="polite" data-status></span></div>`,
  });
const body2 = k.plateHtml({
  fig: "Fig 2",
  title: "Cylinder and slide valve",
  hint: "same engine, magnified",
  readout: "",
  keys: [
    { mark: "lit", label: "Piston and D slide valve, cut through their middles" },
    { mark: "raised", label: "Steam: the stronger the orange, the higher the pressure" },
  ],
  caption: "The near-side cylinder and steam chest from Fig 1, cut through the valve spindle and magnified. The D slide valve slides over three ports: a steam passage to each end of the cylinder and, between them, the exhaust. Once it moves past its 28 mm lap it opens one end of the cylinder to the steam chest, while the hollow of the D connects the other end to the exhaust. When it closes the steam port, at cutoff, the steam already inside goes on expanding and pushing the piston. The readout names what each end is doing and how far the valve is from the middle of its travel.",
  body: `<div class="sl-zoomstage">${zoomSvg}</div>`,
});
const page = k.pageHtml({ title: "How a steam locomotive works", theme: THEME, body: body + body2, script: kitScript() + glScript() + strip("model.mjs") + strip("pose.mjs") + LIVE, width: 900 });
const name = THEME === "light" ? "steam-locomotive-light.html" : "steam-locomotive.html";
const SEARCH = "An interactive cutaway of a small steam locomotive and its tender running along a rolling length of track. Drag to move the reverser and tap to open the regulator; the wheels, rods and Walschaerts valve gear move with it, the fire answers each exhaust beat and steam puffs from the chimney. A second, magnified figure shows the slide valve admitting and exhausting steam from the cylinder. An isometric technical drawing, like a museum sectioned engine.";
writeFileSync(THEME === "light" ? join(HERE, "..", "index.html") : join(HERE, name), page.replace("</title>", `</title><meta name="claude:search" content="${SEARCH}">`));
console.log("wrote", name, `${(page.length / 1024).toFixed(0)} KB`, `${R.items.length} items`, `scale ${KS.toFixed(3)}`);
// Pairs looked at in close-up and judged right: the turned pads straddle their hosts' crests, the saddle's
// curved top is recorded as its hull, and the steam pipe really does drop through the running plate.
A.auditOrExit(R, P, {
  allow: [["chimney.base", "smokebox"], ["dome.base", "barrel"], ["safety.base", "firebox"], ["smokebox", "saddle"]],
  crowd: [["steampipe", "runplate.inner"], ["steampipe", "barrel"]],
});
