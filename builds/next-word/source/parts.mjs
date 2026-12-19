import { TEXT, RAIL, tileWidth } from "./size.mjs";
// Every part of the machine. Static parts are drawn once by the build; moving ones are redrawn by the page from the same code.
export const PLATE = { x: -210, y: -64, w: 408, d: 152, r: 9 };
export const WHEEL = { x: -8, y: -6, z: 118, r: 78, rim: 85, t: 7 };                  // centre, radius of the face, outer radius, thickness
export const TOWER = { x: 134, y: -16, w: 46, d: 84, h: 152 };
export const RODS = { x: -184, y: -34, n: 8, gap: 9.2, top: 30, lift: 11 };            // the score rods, one for each candidate
export const PEGS = 24;
export function makeParts(k, G, P) {
  const at = (p) => k.iso(p, P), S = (s, o = {}) => k.solidSvg(s, o), L = (d, o = {}) => k.lineSvg(d, o);
  const slab = (x, y, w, d, r, z, h, o = {}, bevel = 0.6) => S(k.slabOf({ x, y, w, d, r }, z, h, P, 5, bevel), o);
  const f2 = (v) => +v.toFixed(2), f4 = (v) => +v.toFixed(4);
  // a drawing plane that stands up facing the viewer: u runs along x, v runs down
  const O = at([0, 0, 0]), X = at([1, 0, 0]).map((v, i) => v - O[i]), Z = at([0, 0, 1]).map((v, i) => v - O[i]);
  const plane = (p) => { const o = at(p); return `matrix(${f4(X[0])} ${f4(X[1])} ${f4(-Z[0])} ${f4(-Z[1])} ${f2(o[0])} ${f2(o[1])})`; };
  const move = (p) => { const q = at(p); return `translate(${f2(q[0] - O[0])} ${f2(q[1] - O[1])})`; };
  const axisY = (x, z) => G.frameOf([x, 0, z], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
  const W = WHEEL, hubF = axisY(W.x, W.z), face = W.y + W.t;

  function base() {
    const out = [];
    for (const [x, y] of k.corners(PLATE, 20)) out.push(S(k.cylinder(x, y, 9, -15, 5, P, 24), { tone: "lo" }));
    out.push(S(k.slabOf(PLATE, -10, 10, P, 8, 1.2), { tone: "mid", halo: true }), L(k.planOutline(k.insetPlan(PLATE, 4), 0, P), { tone: "faint" }));
    for (const [x, y] of k.corners(PLATE, 10)) out.push(L(k.ring(x, y, 2.2, 0, P, 18), { tone: "lo" }), k.dotsSvg([at([x, y, 0])], { size: 0.5, tone: "mid" }));
    return out.join("");
  }
  // behind the wheel: a foot, two raked legs, a tie and the bearing the wheel turns on
  function stand() {
    const y0 = W.y - 24, F = axisY(W.x, 0), out = [slab(W.x - 36, y0 - 4, 72, 26, 3, 0, 6, { tone: "mid" })];
    for (const s of [-1, 1]) out.push(S(G.prismOf(F, [[s * 27 - 5, 6], [s * 27 + 5, 6], [s * 7 + 5, W.z], [s * 7 - 5, W.z]], y0 + 2, y0 + 12, P), { tone: "mid" }));
    out.push(S(G.disc(y0 + 1, y0 + 15, 14, hubF, P), { tone: "mid" }), S(G.disc(y0 + 15, W.y, 6, hubF, P), { tone: "mid" }));
    return out.join("");
  }
  const wheelBody = () => S(G.disc(W.y, face, W.rim, hubF, P, { steps: 96, bevel: 0.8 }), { tone: "hi" }) + L(G.circleOf(hubF, face, W.r, P, 120), { tone: "mid" });
  // slices are drawn flat and laid on the wheel's face; `open` sweeps them in, `won` is the slice that came up
  const polar = (a, r) => `${f2(Math.cos(a) * r)} ${f2(Math.sin(a) * r)}`;
  function slices(words, p, open = 1, won = -1) {
    let a = 0; const out = [], TAU = Math.PI * 2, r = W.r;
    words.forEach((w, i) => {
      const a0 = a * TAU * open, a1 = (a + p[i]) * TAU * open; a += p[i];
      if (a1 - a0 < 1e-4) return;
      const full = a1 - a0 > TAU - 1e-3, d = full ? `M${polar(0, r)}A${r} ${r} 0 1 1 ${polar(Math.PI, r)}A${r} ${r} 0 1 1 ${polar(0, r)}Z` : `M0 0L${polar(a0, r)}A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${polar(a1, r)}Z`;
      const label = w === "." ? "full stop" : w === "!" ? "!" : w;
      out.push(`<path class="nw-slice" data-fill="${i === won ? "won" : i % 2 ? (i % 4 === 1 ? 1 : 2) : 0}" d="${d}"/>`);
      const size = Math.min(15, (a1 - a0) * 46 * 0.95, 54 / (Math.max(4, label.length) * 0.64)), mid = full ? 0 : ((a0 + a1) / 2) * (180 / Math.PI);
      if (size > 2.4) out.push(`<text class="nw-word" data-won="${i === won ? 1 : 0}" transform="rotate(${f2(mid)})" x="${r - 6}" y="${f2(size * 0.34)}" font-size="${f2(size)}" text-anchor="end">${label}</text>`);
    });
    return out.join("");
  }
  const faceAt = plane([W.x, face, W.z]);
  // pegs round the rim, one every 15 degrees; `turn` is the wheel's angle clockwise
  function pegs(turn) {
    let out = "";
    for (let i = 0; i < PEGS; i++) { const a = -turn - ((i + 0.5) / PEGS) * Math.PI * 2; out += S(G.disc(face, face + 5, 1.5, axisY(W.x + Math.cos(a) * (W.r + 3.6), W.z + Math.sin(a) * (W.r + 3.6)), P, { steps: 14 }), { tone: "hi" }); }
    return out;
  }
  const hub = () => S(G.solidOf([[face, 13], [face + 4, 13], [face + 6, 11], [face + 6, 5], [face + 10, 5], [face + 11, 4]], hubF, P), { tone: "hi" }) + k.dotsSvg(G.dotsOf(hubF, face + 6, 8.4, 6, P, { all: true }), { size: 0.7, tone: "mid" });

  // the pointer: a springy strip on the tower that the pegs knock aside
  const FLAP = { x: TOWER.x - 4, z: W.z, len: 58 };
  // how far the nearest peg pushes the strip down; the wheel turns clockwise, so pegs come from above
  function push(turn) {
    const step = (Math.PI * 2) / PEGS, d = ((((-turn - step / 2) % step) + step) % step), near = (d > step / 2 ? d - step : d) * (W.r + 3.6);
    return near < 2.4 && near > -4.2 ? (2.4 - near) / FLAP.len : 0;
  }
  function flapper(bend) {
    const F = axisY(FLAP.x, FLAP.z), c = Math.cos(bend), s = Math.sin(bend), q = (u, v) => [-u * c - v * s, -u * s + v * c];
    return S(G.prismOf(F, [q(0, -3.6), q(0, 3.6), q(FLAP.len, 0.8), q(FLAP.len, -0.8)], face + 1.5, face + 4, P), { tone: "hi", lit: true }) + S(G.disc(face + 4, face + 7, 5, F, P), { tone: "hi" }) + k.dotsSvg([at([FLAP.x, face + 7, FLAP.z])], { size: 0.8, tone: "mid" });
  }
  const bracket = () => S(G.prismOf(axisY(0, 0), [[FLAP.x - 7, W.z - 9], [TOWER.x, W.z - 9], [TOWER.x, W.z + 9], [FLAP.x - 7, W.z + 9]], face - 5, face + 1.5, P), { tone: "mid" });

  // the tower holds the temperature knob and feeds tiles out onto the rail
  const KNOB = { x: TOWER.x + TOWER.w / 2, z: 108, r: 13 }, front = TOWER.y + TOWER.d, SWEEP = 1.5 * Math.PI;
  const knobAngle = (t) => Math.PI * 1.25 - (t / 2) * SWEEP;
  function tower() {
    const B = TOWER, out = [slab(B.x - 3, B.y - 3, B.w + 6, B.d + 6, 4, 0, 5, { tone: "mid" }), slab(B.x, B.y, B.w, B.d, 3, 5, B.h - 5, { tone: "hi" }, 1), slab(B.x + 5, B.y + 8, B.w - 10, B.d - 16, 2, B.h, 3, { tone: "mid" })];
    out.push(L(k.pathOf([[5, 80], [B.w - 5, 80], [B.w - 5, 142], [5, 142]].map(([x, z]) => at([B.x + x, front, z])), true), { tone: "lo" }));
    out.push(k.dotsSvg([[8, 83], [B.w - 8, 83], [8, 139], [B.w - 8, 139]].map(([x, z]) => at([B.x + x, front, z])), { size: 0.7, tone: "mid" }));
    for (let i = 0; i <= 10; i++) { const a = knobAngle(i / 5), r = (n) => [KNOB.x + Math.cos(a) * n, front, KNOB.z + Math.sin(a) * n]; out.push(L(k.segment(r(15), r(i % 5 ? 17 : 19), P), { tone: i % 5 ? "lo" : "hi", free: true })); }
    out.push(`<g transform="${plane([KNOB.x, front, 84.5])}"><text class="iso-face-text" data-tone="mid" font-size="4.7" text-anchor="middle">TEMPERATURE</text></g>`);
    for (let i = 0; i < 6; i++) { const z = 48 + i * 4.4; out.push(`<path class="nw-slot" d="${k.pathOf([[10, z], [B.w - 10, z], [B.w - 10, z + 1.6], [10, z + 1.6]].map(([x, v]) => at([B.x + x, front, v])), true)}"/>`); }
    // the side door, its hinges and vents, and a hopper of blank tiles on the roof
    const side = B.x + B.w, sp = (y, z) => at([side, y, z]), box = (y0, y1, z0, z1) => k.pathOf([sp(y0, z0), sp(y1, z0), sp(y1, z1), sp(y0, z1)], true);
    out.push(L(box(B.y + 8, front - 8, 14, 140), { tone: "lo" }), k.dotsSvg([[B.y + 11, 17], [front - 11, 17], [B.y + 11, 137], [front - 11, 137]].map(([y, z]) => sp(y, z)), { size: 0.7, tone: "mid" }));
    for (let i = 0; i < 7; i++) out.push(`<path class="nw-slot" d="${box(B.y + 20, front - 20, 26 + i * 5, 27.8 + i * 5)}"/>`);
    out.push(`<path class="nw-slot" d="${box(front - 17, front - 14, 78, 94)}"/>`);
    for (let i = 0; i < 6; i++) out.push(slab(B.x + 12, B.y + 16 + i * 8.4, B.w - 24, 5.4, 0.8, B.h + 3, 11, { tone: "hi" }, 0.4));
    return out.join("");
  }
  function knob(t) {
    const F = axisY(KNOB.x, KNOB.z), a = knobAngle(t), tip = (r, s) => [KNOB.x + Math.cos(a) * r, s, KNOB.z + Math.sin(a) * r];
    return S(G.disc(front, front + 3, KNOB.r, F, P), { tone: "hi" }) + S(G.disc(front + 3, front + 11, KNOB.r - 2.5, F, P), { tone: "hi", inner: L(G.ribsOf(F, front + 3, front + 11, KNOB.r - 2.5, 30, P, { phase: a }), { tone: "lo" }) }) + L(k.segment(tip(2, front + 11), tip(KNOB.r - 3.4, front + 11), P), { tone: "lit", className: "nw-mark", free: true });
  }

  // score rods: one for each candidate, as tall as its score
  function rods(scores, up) {
    const R = RODS, len = R.n * R.gap, out = [slab(R.x - 4, R.y - 6, len + 6, 24, 2.4, 0, R.top, { tone: "hi" }, 0.8)];
    for (let i = 0; i < R.n; i++) {
      const x = R.x + 4 + i * R.gap, y = R.y + 6, h = 3 + (scores[i] ?? 0) * R.lift * up;
      out.push(L(k.ring(x, y, 3.5, R.top, P, 20), { tone: "mid" }));
      if (scores[i] !== undefined) out.push(S(k.cylinder(x, y, 1.5, R.top, h, P, 14), { tone: "mid" }), S(k.cylinder(x, y, 3.2, R.top + h, 5, P, 18, 0.4), { tone: "hi" }));
    }
    out.push(`<g transform="${plane([R.x - 1 + len / 2, R.y + 18, 12])}"><text class="iso-face-text" data-tone="mid" font-size="6" text-anchor="middle">SCORES</text></g>`);
    return out.join("");
  }

  // the rail: a grooved bed with a fence behind the tiles and a low lip in front
  const bedX = RAIL.x0 - 8, barX = -203, bedW = TOWER.x - bedX;
  const railBack = () => [-150, -60, 30, 112].map((x) => slab(x, RAIL.y - 12, 12, 24, 2, 0, RAIL.z - 4, { tone: "mid" })).join("") + slab(bedX, RAIL.y - 10, bedW, 20, 1.5, RAIL.z - 4, 4, { tone: "hi" }) + slab(bedX, RAIL.y - 9, bedW, 3, 0.8, RAIL.z, 9, { tone: "mid" });
  const railFront = () => slab(bedX, RAIL.y + 5, bedW, 3, 0.8, RAIL.z, 3, { tone: "mid" });
  const TILE = { h: 18, d: 6 };
  // one word tile with its left edge at x = 0; the page slides it along
  function tile(word, lit) {
    const w = tileWidth(word), y = RAIL.y - 3;
    return S(k.slabOf({ x: 0, y, w, d: TILE.d, r: 0.9 }, RAIL.z, TILE.h, P, 3, 0.5), { tone: "hi", lit }) + `<text class="nw-tile" data-lit="${lit ? 1 : 0}" transform="${plane([w / 2, y + TILE.d, RAIL.z + 7.2])}" font-size="${TEXT}" text-anchor="middle">${word}</text>`;
  }

  // the reader: a lens that runs along a bar over every word so far
  const LENS = { r: 14, z: RAIL.z + 10, y: RAIL.y + 10 };
  const barBack = () => slab(barX - 6, RAIL.y - 11, 12, 12, 1.6, 0, 5, { tone: "mid" }) + S(k.cylinder(barX, RAIL.y - 5, 2.4, 5, RAIL.z + 39, P, 16), { tone: "mid" }) + S(G.disc(0, TOWER.x - barX, 1.9, G.frameOf([barX, RAIL.y - 5, RAIL.z + 42], [1, 0, 0], [0, 1, 0], [0, 0, 1]), P), { tone: "hi" });
  function reader() {                                                // drawn at x = 0
    const F = axisY(0, LENS.z), top = LENS.z + LENS.r + 1.5;
    return S(k.slabOf({ x: -9, y: RAIL.y - 11, w: 18, d: 12, r: 2 }, RAIL.z + 37, 10, P, 4, 0.6), { tone: "hi" }) + S(k.slabOf({ x: -3, y: RAIL.y + 1, w: 6, d: 13, r: 1 }, RAIL.z + 40, 4, P, 3, 0.4), { tone: "mid" }) + S(k.slabOf({ x: -2, y: LENS.y + 0.2, w: 4, d: 2.6, r: 0.6 }, top, RAIL.z + 40 - top, P, 3), { tone: "mid" })
      + `<clipPath id="nw-lens"><path d="${G.circleOf(F, LENS.y + 3, LENS.r, P, 48)}"/></clipPath><g clip-path="url(#nw-lens)"><path class="nw-behind" d="${G.circleOf(F, LENS.y + 3, LENS.r, P, 48)}"/><g data-mag></g></g>`
      + `<path class="nw-ring" d="${G.circleOf(F, LENS.y + 3, LENS.r + 2.4, P, 56)}${G.circleOf(F, LENS.y + 3, LENS.r, P, 56)}"/>` + L(G.circleOf(F, LENS.y + 3, LENS.r + 1.2, P, 56), { tone: "lo" });
  }
  const lensAt = at([0, LENS.y + 3, LENS.z]);
  return { push, lensAt, at, plane, move, base, stand, wheelBody, slices, faceAt, pegs, hub, flapper, bracket, tower, knob, rods, railBack, railFront, tile, barBack, reader };
}
