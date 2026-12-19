// Every part of the escalator. Lengths are millimetres: x up the escalator, y across it (the cut-away side is +y), z up.
// The build uses this for the still art and the page uses the same code for whatever moves.
export function makeParts(k, G, P, MODEL) {
  const { M, R, RUN, LOOP, RISE, SPAN, ENDS, Z0, A, B, SMALL, COMB, FLOOR } = MODEL, TAU = Math.PI * 2, U = 0.05, SLOPE = Math.tan((M.incline * Math.PI) / 180);
  const V = G.viewOf(P), LIGHT = G.lightOf(P), W = M.width / 2;
  // the camera is a flat projection, so one set of sums per point is enough
  const E0 = k.iso([0, 0, 0], P), EX = k.iso([U, 0, 0], P).map((v, i) => v - E0[i]), EY = k.iso([0, U, 0], P).map((v, i) => v - E0[i]), EZ = k.iso([0, 0, U], P).map((v, i) => v - E0[i]);
  const at = (x, y, z) => [E0[0] + x * EX[0] + y * EY[0] + z * EZ[0], E0[1] + x * EX[1] + y * EY[1] + z * EZ[1]], world = (p) => [p[0] * U, p[1] * U, p[2] * U];
  const f2 = (v) => (Math.round(v * 100) / 100).toString();
  const line = (pts, closed) => { let d = ""; for (let i = 0; i < pts.length; i++) d += (i ? "L" : "M") + f2(pts[i][0]) + " " + f2(pts[i][1]); return pts.length ? d + (closed ? "Z" : "") : ""; };
  const S = (paths, style) => k.solidSvg(paths, style), L = (d, tone = "lo", more = {}) => k.lineSvg(d, { tone, ...more }), D = (pts, style) => k.dotsSvg(pts.map((p) => at(...p)), { size: 1, ...style });
  const seg = (...pts) => line(pts.map((p) => at(...p)));
  // Layers across the machine. Every moving part keeps to its own layer, so nothing beside the steps can touch anything in another layer.
  const Y = { trail: [308, 343], chain: [352, 386], wheel: [392, 427], post: [434, 474], drive: [480, 506], out: 560, rail: 465, skin: 576 };
  const XL = -640, XR = SPAN + 640;

  // ---- shading
  const toneOf = (nx, ny, nz) => G.toneOf([nx, ny, nz], P);
  const RAMP = [[-0.35, [196, 196, 194]], [0.05, [214, 214, 211]], [0.3, [229, 229, 226]], [0.52, [242, 242, 239]], [0.8, [255, 255, 255]]];
  const DARK = [[-0.35, [38, 38, 42]], [0.05, [46, 46, 51]], [0.3, [56, 56, 62]], [0.52, [68, 68, 75]], [0.8, [84, 84, 92]]];
  const shade = (nx, ny, nz, ramp = RAMP) => {
    const s = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2];
    let i = 0; while (i < ramp.length - 2 && s > ramp[i + 1][0]) i++;
    const t = Math.max(0, Math.min(1, (s - ramp[i][0]) / (ramp[i + 1][0] - ramp[i][0]))), a = ramp[i][1], b = ramp[i + 1][1];
    return `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * t)).join(",")})`;
  };

  // ---- a flat outline in the side view, given thickness across the machine
  const areaOf = (p) => p.reduce((s, [x, z], i) => { const [u, w] = p[(i + 1) % p.length]; return s + x * w - u * z; }, 0);
  function slab(poly, y0, y1, { tone = "mid", crease = "faint", ramp = null, inner = "", face = null } = {}) {
    const p = areaOf(poly) > 0 ? poly : [...poly].reverse(), n = p.length, near = p.map(([x, z]) => at(x, y1, z)), far = p.map(([x, z]) => at(x, y0, z));
    const walls = p.map(([x, z], i) => { const [u, w] = p[(i + 1) % n], l = Math.hypot(u - x, w - z) || 1, nx = (w - z) / l, nz = (x - u) / l; return { i, nx, nz, seen: nx * V[0] + nz * V[2] > 1e-6, key: ((x + u) / 2) * V[0] + ((z + w) / 2) * V[2] }; });
    const paint = (nx, ny, nz) => (ramp ? `fill="${shade(nx, ny, nz, ramp)}"` : ((t) => (t > 3 ? 'class="iso-top"' : `class="iso-shade" data-shade="${t}"`))(toneOf(nx, ny, nz)));
    let out = "", edge = "", soft = "";
    for (const w of walls.filter((x) => x.seen).sort((a, b) => a.key - b.key)) {
      const j = (w.i + 1) % n, quad = line([near[w.i], near[j], far[j], far[w.i]], true);
      const before = walls[(w.i + n - 1) % n], after = walls[j];
      let e = line([far[w.i], far[j]]), c = "";
      if (!before.seen) e += line([near[w.i], far[w.i]]); else if (before.nx * w.nx + before.nz * w.nz < 0.95) c += line([near[w.i], far[w.i]]);
      if (!after.seen) e += line([near[j], far[j]]);
      const own = paint(w.nx, 0, w.nz);
      out += `<path ${own} d="${quad}"/>` + (c ? L(c, crease, { className: "iso-crease" }) : "") + `<path class="iso-line iso-edge" data-tone="${tone}" d="${e}"/>`;
    }
    for (const w of walls) { const j = (w.i + 1) % n, d = line([near[w.i], near[j]]); if (w.seen) soft += d; else edge += d; }
    return `<g class="es-solid">${out}<path ${face ?? paint(0, 1, 0)} d="${line(near, true)}"/>${inner}<path class="iso-line iso-crease" data-tone="${crease}" d="${soft}"/><path class="iso-line iso-edge" data-tone="${tone}" d="${edge}"/></g>`;
  }
  const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const box = (x0, x1, y0, y1, z0, z1, style) => slab(rect(x0, x1, z0, z1), y0, y1, style);
  const lerpLine = (pts) => (x) => { let i = 0; while (i < pts.length - 2 && x > pts[i + 1][0]) i++; const [a, b] = [pts[i], pts[i + 1]]; return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); };
  const between = (pts, x0, x1) => { const z = lerpLine(pts); return [[x0, z(x0)], ...pts.filter(([x]) => x > x0 && x < x1), [x1, z(x1)]]; };
  // the body's two long lines: the edge of the deck beside the steps, and the floor of the pit
  const DECK = [[XL, 75], [837, 75], [837 + RISE / SLOPE, RISE + 75], [XR, RISE + 75]], PIT = [[XL, -885], [1545, -885], [1545 + RISE / SLOPE, RISE - 885], [XR, RISE - 885]];
  const deckAt = lerpLine(DECK), pitAt = lerpLine(PIT);
  const band = (pts, lo, hi, x0 = pts[0][0], x1 = pts[pts.length - 1][0]) => { const p = between(pts, x0, x1); return [...p.map(([x, z]) => [x, z + lo]), ...p.map(([x, z]) => [x, z + hi]).reverse()]; };

  // ---- tracks
  const up = (a) => [-Math.sin(a), Math.cos(a)];
  function stations(s0, s1) { const out = [s0], lo = M.low, hi = RUN - M.high, arc = (M.bend * M.incline * Math.PI) / 180; for (const [a, b] of [[lo, lo + arc], [hi - arc, hi]]) for (let i = 0; i <= 9; i++) { const s = a + ((b - a) * i) / 9; if (s > s0 + 1 && s < s1 - 1) out.push(s); } out.push(s1); return out; }
  const strip = (pts, a, b) => [...pts.map(([x, z, n]) => [x + n[0] * a, z + n[1] * a]), ...pts.map(([x, z, n]) => [x + n[0] * b, z + n[1] * b]).reverse()];
  const path = { // each track as points with the direction that is "up" off its rail
    chainUp: (s0, s1) => stations(s0, s1).map((s) => { const p = MODEL.upper(s); return [p.x, p.z, up(p.a)]; }),
    chainDown: (s0, s1) => stations(s0, s1).map((s) => { const p = MODEL.upper(s); return [p.x, p.z - 2 * R, up(p.a)]; }),
    trailUp: (s0, s1) => stations(s0, s1).map((s) => { const p = MODEL.upper(s); return [p.x - A, p.z - B, up(p.a)]; }),
    trailDown: (s0, s1) => stations(s0, s1).map((s) => { const p = MODEL.upper(s); return [p.x + A, p.z - 2 * R + B, up(p.a)]; }),
  };
  const ringAt = ([cx, cz], g0, g1, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const g = ((g0 + ((g1 - g0) * i) / n) * Math.PI) / 180; return [cx + SMALL * Math.cos(g), cz + SMALL * Math.sin(g), [-Math.cos(g), -Math.sin(g)]]; });
  const HI = [ENDS.high[0] + M.turn, ENDS.high[1]], LO = [ENDS.low[0] - M.turn, ENDS.low[1]], FACE = (Math.atan2(-V[0], V[2]) * 180) / Math.PI;   // where a ring starts to face the viewer
  const c0 = -M.chainR, c1 = c0 - 16, t0 = -M.trailR, t1 = t0 - 16;
  const RAILS = {
    chain: [strip(path.chainDown(30, RUN - 30), c0, c1), strip(path.chainUp(30, RUN - 30), c0, c1)],
    trailBack: [strip([...ringAt(LO, 180 + FACE, 270), ...path.trailDown(0, RUN - A + M.turn).slice(1, -1), ...ringAt(HI, -90, FACE)], t0, t1), strip([[LO[0], LO[1] + SMALL, [0, 1]], ...path.trailUp(A - M.turn + 20, RUN - 20), [HI[0], HI[1] + SMALL, [0, 1]]], t0, t1)],
    trailFront: [strip(ringAt(LO, 90, 180 + FACE), t0, t1), strip(ringAt(HI, FACE, 90), t0, t1)],
  };
  const DARKFACE = { ramp: DARK, tone: "hi", crease: "mid" };

  // ======================================================================== a step
  const SIDE = MODEL.side(), CW = M.chainWheel, TW = M.trailWheel, NS = SIDE.length;
  const ARCN = NS - 5;                                                       // facets of the curved front
  const inset = (poly, by) => { const p = areaOf(poly) > 0 ? poly : [...poly].reverse(), n = p.length, L2 = p.map(([x, z], i) => { const [u, w] = p[(i + 1) % n], l = Math.hypot(u - x, w - z); return [x - ((w - z) / l) * by, z - ((x - u) / l) * by, u - x, w - z]; }); return L2.map((b, i) => { const a = L2[(i + n - 1) % n], det = a[2] * b[3] - a[3] * b[2], t = ((b[0] - a[0]) * b[3] - (b[1] - a[1]) * b[2]) / det; return [a[0] + a[2] * t, a[1] + a[3] * t]; }); };
  const clip = (sub, by) => { let out = sub; const p = areaOf(by) > 0 ? by : [...by].reverse(); p.forEach(([x, z], i) => { const [u, w] = p[(i + 1) % p.length], d = ([a, b]) => (u - x) * (b - z) - (w - z) * (a - x), src = out; out = []; src.forEach((q, j) => { const r = src[(j + 1) % src.length], dq = d(q), dr = d(r); if (dq >= 0) out.push(q); if (dq >= 0 !== dr >= 0) { const t = dq / (dq - dr); out.push([q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t]); } }); }); return out; };
  const POCKETS = [[[28, -42], [280, -42], [106, -212], [90, -212], [57, -160], [36, -100]], [[160, -213], [310, -72], [376, -72], [376, -83]]].map((p) => (areaOf(p) > 0 ? p : [...p].reverse()));
  const BARLINE = (() => { const l = Math.hypot(CW[0] - TW[0], CW[1] - TW[1]), u = [(TW[0] - CW[0]) / l, (TW[1] - CW[1]) / l], n = [u[1], -u[0]], p = (s, h) => [CW[0] + u[0] * s + n[0] * h, CW[1] + u[1] * s + n[1] * h], out = []; for (let i = 0; i <= 8; i++) { const g = (Math.PI * i) / 8; out.push(p(-21 * Math.sin(g), 21 * Math.cos(g))); } for (let i = 0; i <= 8; i++) { const g = (Math.PI * i) / 8; out.push(p(l + 21 * Math.sin(g), -21 * Math.cos(g))); } return out; })();   // the bar that holds a step's two wheels a fixed distance apart
  const EDGE = 24, GROOVES = 17;
  const SAFE = "#f5b800";
  // the drawing of a step turned by `tilt`, about its chain wheel. A list of [d, fill or class], always the same length, so the page can reuse the same elements.
  function stepPaths(tilt) {
    const cs = Math.cos(tilt), sn = Math.sin(tilt), o = at(0, 0, 0);
    const to = ([x, z], y) => { const dx = x - CW[0], dz = z - CW[1], p = at(dx * cs - dz * sn, y, dx * sn + dz * cs); return [p[0] - o[0], p[1] - o[1]]; };
    const norm = (nx, nz) => [nx * cs - nz * sn, nx * sn + nz * cs], seen = ([nx, nz]) => nx * V[0] + nz * V[2] > 1e-6;
    const quad = (a, b, y0 = -W, y1 = W) => line([to(a, y0), to(b, y0), to(b, y1), to(a, y1)], true);
    const near = SIDE.map((p) => to(p, W)), far = SIDE.map((p) => to(p, -W)), hull = G.hullOf([...near, ...far]);
    const out = [[line(hull, true), shade(0, 1, 0)]];
    // tread: cleats run the way the step travels; yellow edges
    const top = norm(0, 1), t = seen(top);
    out.push([t ? quad([0, 0], [400, 0]) : "", shade(top[0], 0, top[1])]);
    let d = ""; if (t) for (let i = 1; i < GROOVES; i++) { const y = -W + EDGE + ((2 * W - 2 * EDGE) * i) / GROOVES; d += line([to([EDGE, 0], y), to([400, 0], y)]); }
    out.push([d, "groove"]);
    out.push([t ? line([[0, -W], [400, -W], [400, -W + EDGE], [EDGE, -W + EDGE], [EDGE, W - EDGE], [400, W - EDGE], [400, W], [0, W]].map(([x, y]) => to([x, 0], y)), true) : "", "safe"]);
    // the curved front
    d = ""; let g = "";
    const runs = []; for (let i = 0; i < ARCN; i++) { const [a, b] = [SIDE[i], SIDE[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = norm((b[1] - a[1]) / l, (a[0] - b[0]) / l); runs.push(seen(n)); if (seen(n)) d += quad(a, b); }
    const mid = norm(-Math.cos(0.28), -Math.sin(0.28)), first = runs.indexOf(true), last = runs.lastIndexOf(true);
    out.push([d, shade(mid[0], 0, mid[1])]);
    if (first >= 0) for (let i = 1; i < GROOVES; i++) { const y = -W + ((2 * W) * i) / GROOVES; g += line(SIDE.slice(first, last + 2).map((p) => to(p, y))); }
    out.push([g, "groove"]);
    // underneath: two foot faces, the long sloping underside with its pressed recess and ribs, the back edge
    const faces = []; for (let i = ARCN; i < NS - 1; i++) { const [a, b] = [SIDE[i], SIDE[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); faces.push([a, b, norm((b[1] - a[1]) / l, (a[0] - b[0]) / l)]); }
    for (const [a, b, n] of faces) out.push([seen(n) ? quad(a, b) : "", shade(n[0], 0, n[1])]);
    const [ua, ub, un] = faces[2], u = seen(un), on = (f) => [ua[0] + (ub[0] - ua[0]) * f, ua[1] + (ub[1] - ua[1]) * f];
    const bays = [[-W + 34, -22], [22, W - 34]];
    out.push([u ? bays.map(([p, q]) => quad(on(0.14), on(0.86), p, q)).join("") : "", shade(un[0], 0, un[1], [[-0.35, [150, 150, 150]], [0.8, [186, 186, 184]]])]);
    out.push([u ? bays.map(([p, q]) => quad(on(0.14), on(0.86), p, q) + [1, 2, 3].map((i) => { const y = p + ((q - p) * i) / 4; return line([to(on(0.14), y), to(on(0.86), y)]); }).join("")).join("") : "", "rib"]);
    // the near side: two pockets in the casting, with the bar that joins the two wheels left between them
    out.push([line(near, true), shade(0, 1, 0)]);
    let wall = "", floor = "";
    for (const q of POCKETS) {
      wall += line(q.map((p) => to(p, W)), true);
      const back = q.map((p) => to(p, W - 46)), face = q.map((p) => to(p, W)), shown = clip(back.map(([x, y]) => [x, -y]), face.map(([x, y]) => [x, -y]));
      if (shown.length > 2) floor += line(shown.map(([x, y]) => [x, -y]), true);
    }
    out.push([wall, "rgb(226,226,223)"], [floor, "rgb(178,178,176)"], [wall, "pocket"]);
    const bar = line(BARLINE.map((p) => to(p, W)), true); out.push([bar, "rgb(252,252,250)"], [bar, "bar"]);
    out.push([line([[0, 0], [400, 0], [400, -20], [2, -20]].map((p) => to(p, W)), true), "safe"]);
    // creases and outline
    let c = "", e = ""; const vis = SIDE.map((a, i) => { const b = SIDE[(i + 1) % NS], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return seen(norm((b[1] - a[1]) / l, (a[0] - b[0]) / l)); });
    SIDE.forEach((_, i) => { const j = (i + 1) % NS, h = (i + NS - 1) % NS; if (vis[i]) c += line([near[i], near[j]]); if (vis[i] && vis[h] && !(i > 0 && i < ARCN)) c += line([near[i], far[i]]); });
    e = line(hull, true);
    out.push([c, "crease"], [e, "edge"]);
    return out;
  }
  const KIND = { safe: 'class="iso-line es-safe"', bar: 'class="iso-line es-bar"', groove: 'class="iso-line es-groove"', rib: 'class="iso-line es-rib"', pocket: 'class="iso-line es-pocket"', crease: 'class="iso-line iso-crease es-crease"', edge: 'class="iso-line iso-edge" data-tone="hi"' };
  const stepSvg = (tilt) => stepPaths(tilt).map(([d, s]) => `<path ${KIND[s] ?? `fill="${s}"`} d="${d}"/>`).join("");
  const shift = (x, y, z) => { const p = at(x, y, z), o = at(0, 0, 0); return `translate(${f2(p[0] - o[0])} ${f2(p[1] - o[1])})`; };
  const move = (x, y, z) => { const p = at(x, y, z); return `translate(${f2(p[0])} ${f2(p[1])})`; };
  const outlineOf = (s) => { const p = MODEL.step(s); return SIDE.map((q) => MODEL.place(p, q)); };

  // ---- painting order. The direction that separates two convex outlines best, pointing from the first to the second.
  function between2(p, q) {
    let best = -1e9, dir = [0, 0];
    for (const [a, b, sign] of [[p, q, 1], [q, p, -1]]) {
      const c = areaOf(a) > 0 ? a : [...a].reverse();
      c.forEach(([x, z], i) => { const [u, w] = c[(i + 1) % c.length], l = Math.hypot(u - x, w - z), nx = (w - z) / l, nz = (x - u) / l, g = Math.min(...b.map(([r, s]) => nx * (r - x) + nz * (s - z))); if (g > best) { best = g; dir = [nx * sign, nz * sign]; } });
    }
    return dir;
  }
  // Going round the loop, each step hides the next one or is hidden by it. That changes over once at each end; find where.
  const ahead = (s) => { const [x, z] = between2(outlineOf(s), outlineOf(s + M.pitch)); return x * V[0] + z * V[2]; };   // > 0 when the step ahead is nearer the viewer
  function change(lo, hi) { const start = ahead(lo) > 0; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (ahead(m) > 0 === start) lo = m; else hi = m; } return (lo + hi) / 2; }
  const D2 = 180 / Math.PI, TURN = Math.PI * R, LAST = 2 * RUN + TURN, TOP = change(RUN, RUN + TURN), BOTTOM = change(LAST, LAST + TURN);
  const S1 = RUN + ((90 - FACE) / D2) * R, S3 = LAST + ((90 - FACE) / D2) * R;                                            // where a step passes from in front of the shafts to behind them, and back
  // `front` is true for the steps painted over whatever sits inside the loop.
  function rank(s) {
    s = MODEL.wrap(s);
    if (s > S1 && s <= TOP) return { front: false, key: 2e5 - s };          // right-hand end, lower half
    if (s > TOP && s <= S3) return { front: false, key: s };                // underneath
    if (s > S3 && s <= BOTTOM) return { front: true, key: s - 1e5 };        // left-hand end, going up
    return { front: true, key: 1e5 - (s > TOP ? s - LOOP : s) };            // the steps you see
  }

  // ======================================================================== wheels, chains and sprockets, each in its own layer
  const oval = (y, r, n = 22) => Array.from({ length: n }, (_, i) => { const g = (i / n) * TAU; return at(r * Math.cos(g), y, r * Math.sin(g)); });
  const O = at(0, 0, 0), rel = (pts) => pts.map(([x, y]) => [x - O[0], y - O[1]]);
  function wheel(r, [y0, y1], dark) {
    const body = line(G.hullOf(rel([...oval(y0, r), ...oval(y1, r)])), true), face = line(rel(oval(y1, r)), true), hub = line(rel(oval(y1, r * 0.52)), true), pin = line(rel(oval(y1, r * 0.2, 12)), true);
    return dark
      ? `<path fill="#2b2b30" d="${body}"/><path fill="#3c3c43" d="${face}"/><path fill="#f4f4f1" d="${hub}"/><path class="iso-line" data-tone="hi" d="${body}${hub}${pin}"/>`
      : `<path fill="#e2e2df" d="${body}"/><path fill="#ffffff" d="${face}"/><path class="iso-line" data-tone="hi" d="${body}${face}${hub}"/><path class="iso-line" data-tone="hi" style="fill:#26262a" d="${pin}"/>`;
  }
  const wheels = { chain: wheel(M.chainR, Y.wheel, true), trail: wheel(M.trailR, Y.trail, false) };
  const spin = (x, z, y, r, turn) => { let d = ""; for (let i = 0; i < 3; i++) { const g = turn + (i * TAU) / 3; d += line([at(x + r * 0.2 * Math.cos(g), y, z + r * 0.2 * Math.sin(g)), at(x + r * 0.52 * Math.cos(g), y, z + r * 0.52 * Math.sin(g))]); } return d; };
  const axle = line(G.hullOf(rel([...oval(W, 13, 12), ...oval(Y.chain[0], 13, 12)])), true);
  // one link plate from pin to pin
  const plate = ([x0, z0], [x1, z1], y, wide, waist) => {
    const l = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l, p = (s, h) => at(x0 + ux * s - uz * h, y, z0 + uz * s + ux * h);
    const ends = (s, sgn) => Array.from({ length: 7 }, (_, i) => { const g = (Math.PI * (i / 6 - 0.5)) ; return p(s + sgn * wide * Math.cos(g), sgn * wide * Math.sin(g)); });
    return line([...ends(l, 1), p(l * 0.68, waist), p(l * 0.32, waist), ...ends(0, -1), p(l * 0.32, -waist), p(l * 0.68, -waist)], true);
  };
  function links(pins, y, wide, waist, dot, closed = true) {
    const even = [], odd = []; let holes = "";
    pins.forEach((p, i) => { if (closed || i < pins.length - 1) (i % 2 ? odd : even).push(plate(p, pins[(i + 1) % pins.length], i % 2 ? y : y - 5, wide, waist)); const c = at(p[0], y, p[1]), r = dot * at1; holes += `M${f2(c[0] - r)} ${f2(c[1])}a${f2(r)} ${f2(r)} 0 1 0 ${f2(2 * r)} 0a${f2(r)} ${f2(r)} 0 1 0 ${f2(-2 * r)} 0Z`; });
    return [even.join(""), odd.join(""), holes];
  }
  const at1 = Math.hypot(at(1, 0, 0)[0] - O[0], at(1, 0, 0)[1] - O[1]);
  const chainPins = (travel, n = M.steps * M.links) => Array.from({ length: n }, (_, i) => { const p = MODEL.chain(travel + i * MODEL.LINK); return [p.x, p.z]; });
  // a toothed wheel in the side view: seats for the pins, and windows between the spokes
  function cog([cx, cz], r, teeth, seat, tip, turn, spokes, rim, hub) {
    const pt = (q, g) => [cx + q * Math.cos(g), cz + q * Math.sin(g)], edge = [], holes = [], half = Math.PI / teeth;
    for (let i = 0; i < teeth; i++) { const g = turn + i * 2 * half; for (const a of [-0.9, -0.5, 0, 0.5, 0.9]) edge.push(pt(r - seat * Math.cos(a * 1.35), g + (seat * Math.sin(a * 1.35)) / r)); edge.push(pt(r + tip, g + half * 0.82), pt(r + tip, g + half * 1.18)); }
    for (let i = 0; i < spokes; i++) { const g0 = turn + (i * TAU) / spokes, g1 = g0 + TAU / spokes, w = 0.5 * rim, q = []; const in0 = hub, out0 = r - rim; for (let j = 0; j <= 6; j++) q.push(pt(out0, g0 + w / out0 + ((g1 - g0 - (2 * w) / out0) * j) / 6)); for (let j = 3; j >= 0; j--) q.push(pt(in0, g0 + w / in0 + ((g1 - g0 - (2 * w) / in0) * j) / 3)); holes.push(q); }
    return (y) => [edge, ...holes].map((q) => line(q.map(([x, z]) => at(x, y, z)), true)).join("");
  }
  const mainCog = (end, travel) => cog(ENDS[end], R, M.teeth, 19, 15, (end === "high" ? Math.PI / 2 : -Math.PI / 2) - travel / R, 5, 52, 96);

  // ---- an open chain round two wheels: centres, radii. `at(d)` is the point d along it, clockwise from the top of wheel a.
  function loopOf([ax, az], ra, [bx, bz], rb, pitch) {
    const c = Math.hypot(bx - ax, bz - az), aim = Math.atan2(bz - az, bx - ax) + (bx < ax && bz < az ? TAU : 0), w = Math.asin((ra - rb) / c), flat = c * Math.cos(w), big = ra * (Math.PI + 2 * w), small = rb * (Math.PI - 2 * w), length = 2 * flat + big + small, a0 = aim - Math.PI / 2 + w, a1 = a0 - big / ra, on = (x, z, r, g) => [x + r * Math.cos(g), z + r * Math.sin(g)], mix = (p, q, f) => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f], n = Math.round(length / pitch);
    const point = (d) => {
      d = ((d % length) + length) % length;
      if (d < big) return on(ax, az, ra, a0 - d / ra); d -= big;
      if (d < flat) return mix(on(ax, az, ra, a1), on(bx, bz, rb, a1), d / flat); d -= flat;
      if (d < small) return on(bx, bz, rb, a1 - d / rb);
      return mix(on(bx, bz, rb, a0), on(ax, az, ra, a0), (d - small) / flat);
    };
    return { length, n, pins: (d) => Array.from({ length: n }, (_, i) => point(d + (i * length) / n)), turnA: (d) => a0 - d / ra, turnB: (d) => a1 - (d - big - flat) / rb };
  }
  // the gearbox sits where a whole number of links fits
  const PITCH = 50.8, r0 = (M.driveTeeth[0] * PITCH) / TAU, r1 = (M.driveTeeth[1] * PITCH) / TAU, AIM = (181.9 * Math.PI) / 180, gearAt = (c) => [ENDS.high[0] + c * Math.cos(AIM), ENDS.high[1] + c * Math.sin(AIM)];
  let CD = 1330; { const want = Math.round(loopOf(ENDS.high, r1, gearAt(CD), r0, PITCH).length / PITCH) * PITCH; for (let i = 0; i < 40; i++) CD += (want - loopOf(ENDS.high, r1, gearAt(CD), r0, PITCH).length) / 2; }
  const GB = gearAt(CD), DRIVE = loopOf(ENDS.high, r1, GB, r0, PITCH);
  const driven = (travel) => { const d = (travel * r1) / R; return { pins: DRIVE.pins(d), big: cog(ENDS.high, r1, M.driveTeeth[1], 13, 8, DRIVE.turnA(d), 0, 34, 70), small: cog(GB, r0, M.driveTeeth[0], 13, 8, DRIVE.turnB(d), 0, 20, 30) }; };
  const bolts = ([cx, cz], r, n, turn, y, size) => { let d = ""; for (let i = 0; i < n; i++) { const g = turn + (i * TAU) / n, c = at(cx + r * Math.cos(g), y, cz + r * Math.sin(g)), q = size * at1; d += `M${f2(c[0] - q)} ${f2(c[1])}a${f2(q)} ${f2(q)} 0 1 0 ${f2(2 * q)} 0a${f2(q)} ${f2(q)} 0 1 0 ${f2(-2 * q)} 0Z`; } return d; };

  // ---- handrail: one closed loop, over the balustrade and back through the pit
  function round(points) { // closed polyline, each corner [x, z, radius]
    const out = [], n = points.length;
    points.forEach(([x, z, r], i) => {
      const a = points[(i + n - 1) % n], b = points[(i + 1) % n], da = [a[0] - x, a[1] - z], db = [b[0] - x, b[1] - z], la = Math.hypot(...da), lb = Math.hypot(...db), ua = da.map((v) => v / la), ub = db.map((v) => v / lb), turn = Math.acos(Math.max(-1, Math.min(1, ua[0] * ub[0] + ua[1] * ub[1]))), t = r / Math.tan(turn / 2), mid = [ua[0] + ub[0], ua[1] + ub[1]], lm = Math.hypot(...mid), c = [x + (mid[0] / lm) * (r / Math.sin(turn / 2)), z + (mid[1] / lm) * (r / Math.sin(turn / 2))];
      const p0 = [x + ua[0] * t, z + ua[1] * t], g0 = Math.atan2(p0[1] - c[1], p0[0] - c[0]); let sweep = Math.PI - turn; if (ua[0] * ub[1] - ua[1] * ub[0] > 0) sweep = -sweep;
      const steps = Math.max(4, Math.ceil(Math.abs(sweep) * Math.sqrt(r) * 0.9)); for (let j = 0; j <= steps; j++) { const g = g0 + (sweep * j) / steps; out.push([c[0] + r * Math.cos(g), c[1] + r * Math.sin(g), sweep < 0 ? [Math.cos(g), Math.sin(g)] : [-Math.cos(g), -Math.sin(g)]]); }
    });
    return out;
  }
  const NL = -505, NR = SPAN + 505, HR = [[NL, 290, 329], [NL, 950, 329], [811, 950, 900], [811 + RISE / SLOPE, RISE + 950, 900], [NR, RISE + 950, 329], [NR, RISE + 290, 329], [SPAN + 60, RISE + 290, 130], [SPAN + 60, RISE - 712, 200], [1322 + RISE / SLOPE, RISE - 712, 900], [1322, -712, 900], [-60, -712, 200], [-60, 290, 130]];
  const HAND = round(HR), HLEN = []; { let s = 0; HAND.forEach((p, i) => { HLEN.push(s); const q = HAND[(i + 1) % HAND.length]; s += Math.hypot(q[0] - p[0], q[1] - p[1]); }); HLEN.push(s); }
  const HTOTAL = HLEN[HLEN.length - 1], MARKS = Math.round(HTOTAL / (M.pitch / 2)), HRATE = HTOTAL / MARKS / (M.pitch / 2);   // how much faster than the steps it runs
  function handAt(d) { d = ((d % HTOTAL) + HTOTAL) % HTOTAL; let lo = 0, hi = HAND.length; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (HLEN[m] <= d) lo = m; else hi = m; } const a = HAND[lo], b = HAND[(lo + 1) % HAND.length], t = (d - HLEN[lo]) / (HLEN[lo + 1] - HLEN[lo] || 1); return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, a: Math.atan2(b[1] - a[1], b[0] - a[0]) }; }
  const HW = 40, HT = [-14, 20];                                            // half-width of the handrail, and its faces either side of its middle line
  // the part of the loop above the deck, from where it comes out of the bottom deck to where it goes in at the top
  const inLow = HAND.findIndex(([x, z], i) => i > 20 && Math.abs(x + 60) < 1 && z > 75), inHigh = HAND.findIndex(([x, z]) => Math.abs(x - SPAN - 60) < 1 && z > RISE + 75);
  const OVER = [[-60, 75, [-1, 0]], ...HAND.slice(inLow), ...HAND.slice(0, inHigh + 1), [SPAN + 60, RISE + 75, [-1, 0]]], UNDER = [[SPAN + 60, RISE + 60, [1, 0]], ...HAND.slice(inHigh + 1, inLow), [-60, 60, [-1, 0]]];
  const handrail = (side) => slab(strip(OVER, HT[0], HT[1]), side * Y.rail - HW, side * Y.rail + HW, DARKFACE);
  const handUnder = (side) => slab(strip(UNDER, HT[0], HT[1]), side * Y.rail - HW, side * Y.rail + HW, DARKFACE);
  // pairs of rollers squeeze the handrail in the pit and pull it along; a chain from the top shaft turns them
  const GRIP = { r: 46, n: 4, x0: 2090, gap: 112 }, gripOn = (x, h) => { const z0 = -712 + (x - 1322) * SLOPE; return [x - h * Math.sin(Math.PI / 6), z0 + h * Math.cos(Math.PI / 6)]; };
  const ROLLERS = Array.from({ length: GRIP.n }, (_, i) => { const x = GRIP.x0 + i * GRIP.gap; return [gripOn(x, -HT[1] - GRIP.r), gripOn(x, GRIP.r - HT[0])]; });
  const GRIPHUB = gripOn(GRIP.x0 + 1.5 * GRIP.gap, 0), LINKAGE = loopOf(ENDS.high, 96, GRIPHUB, 96, 42);
  function handMarks(travel, side, part) {
    let d = ""; const y0 = side * Y.rail - HW, y1 = side * Y.rail + HW;
    for (let i = 0; i < MARKS; i++) {
      const p = handAt(travel * HRATE + (i * HTOTAL) / MARKS), nx = -Math.sin(p.a), nz = Math.cos(p.a);
      if (p.z < deckAt(p.x) + 6 !== (part === "under")) continue;
      const out = nx * V[0] + nz * V[2] > 0.02, h = out ? HT[1] : HT[0], q = (y, e) => at(p.x + nx * e, y, p.z + nz * e);
      d += line([q(y1, out ? HT[0] : HT[1]), q(y1, h), q(y0, h)]);
    }
    return d;
  }

  return { U, V, LIGHT, W, Y, XL, XR, at, world, line, seg, S, L, D, slab, rect, box, band, between, lerpLine, strip, shade, toneOf, shift, move, DARK, DARKFACE, DECK, PIT, deckAt, pitAt, RAILS, HI, LO, t0, t1, c0, c1, FACE, SAFE, SLOPE,
    SIDE, stepPaths, stepSvg, KIND, outlineOf, rank, wheels, wheel, oval, rel, axle, links, chainPins, cog, mainCog, driven, GB, r0, r1, bolts, loopOf, GRIP, gripOn, ROLLERS, GRIPHUB, LINKAGE, spin, HAND, handAt, handrail, handUnder, handMarks, OVER, HRATE, HTOTAL, UNDER, inset, areaOf, f2, path, stations };
}
