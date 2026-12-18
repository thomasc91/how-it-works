// Every part of the trebuchet. World units: 20 per metre, x forward (the throw), y across, z up from the plate.
// The build uses this for the static art and the page uses the same code to rebuild the moving parts.
export function makeParts(k, G, P, MODEL, uid = "tr") {
  const M = MODEL.M, U = 20, AX = M.H * U;
  const V = G.viewOf(P);
  const at = (p) => k.iso(p, P);
  const S = (paths, style) => k.solidSvg(paths, style);
  const L = (d, style) => k.lineSvg(d, style);
  const D = (pts, style) => k.dotsSvg(pts.map(at), style);
  const seg = (...pts) => k.pathOf(pts.map(at));
  const W = ([x, z], y = 0) => [x * U, y, AX + z * U];          // model metres to world
  const { add3, sub3, mul3, dot3, unit3, cross3 } = G;

  // ---- convex solids from two matching loops of corners
  function hexa(a, b) {
    const n = a.length, all = [...a, ...b], mid = mul3(all.reduce(add3), 1 / all.length);
    const faces = [a.map((_, i) => i), b.map((_, i) => n + i)];
    for (let i = 0; i < n; i++) faces.push([i, (i + 1) % n, n + ((i + 1) % n), n + i]);
    const flat = all.map(at), buckets = [[], [], [], [], []], seen = [], normals = [];
    for (const f of faces) {
      let nor = unit3(cross3(sub3(all[f[1]], all[f[0]]), sub3(all[f[2]], all[f[0]])));
      const c = mul3(f.map((i) => all[i]).reduce(add3), 1 / f.length);
      if (dot3(nor, sub3(c, mid)) < 0) nor = mul3(nor, -1);
      const vis = dot3(nor, V) > 1e-6;
      seen.push(vis); normals.push(nor);
      if (vis) buckets[G.toneOf(nor, P)].push(k.pathOf(f.map((i) => flat[i]), true));
    }
    const crease = [];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, side = 2 + i, prev = 2 + ((i + n - 1) % n);
      if (seen[0] && seen[side]) crease.push(k.pathOf([flat[i], flat[j]]));
      if (seen[1] && seen[side]) crease.push(k.pathOf([flat[n + i], flat[n + j]]));
      if (seen[side] && seen[prev]) crease.push(k.pathOf([flat[i], flat[n + i]]));
    }
    const hull = k.pathOf(G.hullOf(flat), true);
    return { fill: hull, outline: hull, crease: crease.join(""), top: buckets[4].join(""), shades: buckets.slice(0, 4).map((l) => l.join("")), seen, normals };
  }
  // an open iron or rope sleeve round the beam: only the outer faces you can see, so the beam runs on through it.
  // caps: which of the two ends is closed (the tip of the socket)
  function sleeve(a, b, caps = [false, false]) {
    const h = hexa(a, b), flat = [a.map(at), b.map(at)], vis = [0, 1, 2, 3].filter((i) => h.seen[2 + i]);
    if ((caps[0] && h.seen[0]) || (caps[1] && h.seen[1])) return h;
    const first = vis.find((i) => !vis.includes((i + 3) % 4)), run = vis.map((_, n) => (first + n) % 4), line = [...run, (run[run.length - 1] + 1) % 4];
    const strip = k.pathOf([...line.map((i) => flat[0][i]), ...line.map((i) => flat[1][i]).reverse()], true);
    const buckets = [[], [], [], [], []];
    for (const i of run) buckets[G.toneOf(h.normals[2 + i], P)].push(k.pathOf([flat[0][i], flat[0][(i + 1) % 4], flat[1][(i + 1) % 4], flat[1][i]], true));
    return { fill: strip, outline: strip, crease: run.slice(1).map((i) => k.pathOf([flat[0][i], flat[1][i]])).join(""), top: buckets[4].join(""), shades: buckets.slice(0, 4).map((l) => l.join("")) };
  }
  // timber from p to q; w and h are half-width vectors; ends square, or cut by planes [normal, point]
  function timberCorners(p, q, w, h, cut0, cut1) {
    const d = unit3(sub3(q, p));
    const loop = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => add3(mul3(w, i), mul3(h, j)));
    const end = (o, cut) => loop.map((off) => {
      const s = add3(o, off);
      if (!cut) return s;
      const [nor, pt] = cut;
      return add3(s, mul3(d, dot3(nor, sub3(pt, s)) / dot3(nor, d)));
    });
    return [end(p, cut0), end(q, cut1)];
  }
  const lerp = (a, b, t) => G.lerp3(a, b, t);
  // a timber with a sawn seam running end to end on its visible long faces, and end grain
  function timber(p, q, w, h, { cut0, cut1, tone = "mid", seam = 0.36, extra = "", grain = true } = {}) {
    const [a, b] = timberCorners(p, q, w, h, cut0, cut1);
    const paths = hexa(a, b);
    let inner = "";
    if (seam) {
      let d = "";
      for (let i = 0; i < 4; i++) if (paths.seen[2 + i]) { const j = (i + 1) % 4; d += seg(lerp(a[i], a[j], seam), lerp(b[i], b[j], seam)); }
      inner += L(d, { tone: "faint" });
    }
    if (grain) [[0, a], [1, b]].forEach(([i, f]) => {
      if (!paths.seen[i]) return;
      const c = mul3(f.reduce(add3), 1 / 4);
      for (const s of [0.3, 0.62]) {
        const ring = [];
        for (let t = 0; t < 20; t++) { const g = (t / 20) * Math.PI * 2; ring.push(add3(c, add3(mul3(sub3(lerp(f[0], f[1], 0.5), c), Math.sin(g) * s), mul3(sub3(lerp(f[1], f[2], 0.5), c), Math.cos(g) * s)))); }
        inner += L(k.pathOf(ring.map(at), true), { tone: "faint" });
      }
    });
    return S(paths, { tone, inner: inner + extra });
  }
  const box3 = (x0, x1, y0, y1, z0, z1, style) => S(hexa([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]), style);
  // a convex [x, z] polygon extruded across the machine
  const slabY = (poly, y0, y1) => hexa(poly.map(([x, z]) => [x, y0, z]), poly.map(([x, z]) => [x, y1, z]));
  const acrossY = (x, z, y = 0) => G.frameOf([x, y, z], [0, 1, 0], [1, 0, 0], [0, 0, -1]);

  // ---- painter's order: every part is a convex [x, z] outline over a span of y, so a plane always
  // separates two of them; whichever lies on the viewer's side of that plane is drawn later.
  function nearer(A, B) { // > 0 when A is in front of B
    if (A.y0 >= B.y1 - 0.01) return 1;
    if (B.y0 >= A.y1 - 0.01) return -1;
    let best = -1e9, sign = 0;
    const test = (p, q, dir) => {
      const cx = p.reduce((s, v) => s + v[0], 0) / p.length, cz = p.reduce((s, v) => s + v[1], 0) / p.length;
      for (let i = 0; i < p.length; i++) {
        const [x0, z0] = p[i], [x1, z1] = p[(i + 1) % p.length];
        let nx = z1 - z0, nz = x0 - x1; const len = Math.hypot(nx, nz); if (len < 1e-6) continue;
        nx /= len; nz /= len;
        if (nx * (x0 - cx) + nz * (z0 - cz) < 0) { nx = -nx; nz = -nz; }
        const gap = Math.min(...q.map(([x, z]) => nx * (x - x0) + nz * (z - z0)));
        const turn = nx * V[0] + nz * V[2];
        if (gap > best) { best = gap; sign = Math.abs(turn) < 0.06 ? 0 : dir * Math.sign(turn); }   // a plane seen edge-on hides nothing
      }
    };
    test(A.poly, B.poly, -1); test(B.poly, A.poly, 1);
    return sign;
  }
  const shadowOf = (it) => G.hullOf(it.poly.flatMap(([x, z]) => [at([x, it.y0, z]), at([x, it.y1, z])]));
  function apart(p, q) {                                          // do two convex outlines miss each other on screen?
    for (const [a, b] of [[p, q], [q, p]]) {
      const cx = a.reduce((s, v) => s + v[0], 0) / a.length, cy = a.reduce((s, v) => s + v[1], 0) / a.length;
      for (let i = 0; i < a.length; i++) {
        const [x0, y0] = a[i], [x1, y1] = a[(i + 1) % a.length], len = Math.hypot(x1 - x0, y1 - y0);
        if (len < 1e-6) continue;
        let nx = (y1 - y0) / len, ny = (x0 - x1) / len;
        if (nx * (x0 - cx) + ny * (y0 - cy) < 0) { nx = -nx; ny = -ny; }
        if (b.every(([x, y]) => nx * (x - x0) + ny * (y - y0) > -0.2)) return true;
      }
    }
    return false;
  }
  function ordered(items) {
    const shadow = items.map(shadowOf), done = new Set(), out = [];
    const visit = (i, path) => {
      if (done.has(i)) return;
      if (path.includes(i)) { globalThis.TR_CYCLE?.([...path, i].map((n) => items[n].name).join(" > ")); return; }
      for (let j = 0; j < items.length; j++) {
        if (j === i || done.has(j) || nearer(items[i], items[j]) <= 0 || apart(shadow[i], shadow[j])) continue;
        visit(j, [...path, i]);
      }
      if (!done.has(i)) { done.add(i); out.push(items[i]); }
    };
    items.forEach((_, i) => visit(i, []));
    return out;
  }
  const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

  // ======================================================================== the moving parts
  const BEAM_Y = 3.4, LONG = M.long * U, SHORT = M.short * U;
  const HALF = (s) => 5.2 - (s > 0 ? (2.9 * s) / LONG : 0);   // half the beam's depth at station s
  const BANDS = [-24, -11, 13, 34, 55, 76, 97];
  const PIN_S = 110, RING_S = 115;

  function beamItem(a, pin) {
    const u = [Math.cos(a), 0, Math.sin(a)], n = [-Math.sin(a), 0, Math.cos(a)];
    const o = [0, 0, AX];
    const pt = (s, h, y) => [o[0] + u[0] * s + n[0] * h, y, o[2] + u[2] * s + n[2] * h];
    const loop = (s, g = 0) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => pt(s, j * (HALF(s) + g), i * (BEAM_Y + g)));
    const S0 = -SHORT - 7, S1 = LONG - 1;
    const body = hexa(loop(0), loop(S1)), butt = hexa(loop(S0), loop(0));
    const faces = (sA, sB) => {                                  // laminate seams on the visible long faces
      let d = "";
      for (const j of [1, -1]) if (dot3([n[0] * j, 0, n[2] * j], V) > 0.02) d += seg(pt(sA, j * HALF(sA), 0), pt(sB, j * HALF(sB), 0));
      return d + seg(pt(sA, 0.24 * HALF(sA), BEAM_Y), pt(sB, 0.24 * HALF(sB), BEAM_Y)) + seg(pt(sA, -0.4 * HALF(sA), BEAM_Y), pt(sB, -0.4 * HALF(sB), BEAM_Y));
    };
    const along = u[0] * V[0] + u[2] * V[2];                     // > 0: the tip end is nearer the viewer
    const parts = [];
    parts.push({ name: "arm", s: LONG / 2, svg: S(body, { tone: "hi", inner: L(faces(0, S1), { tone: "faint" }) }) });
    let end = "";
    if (butt.seen[0]) {
      const c = pt(S0, 0, 0), r = [];
      for (let t = 0; t < 22; t++) { const g = (t / 22) * Math.PI * 2; r.push(add3(c, [n[0] * Math.sin(g) * 3, Math.cos(g) * 2.1, n[2] * Math.sin(g) * 3])); }
      end = L(k.pathOf(r.map(at), true), { tone: "lo" });
    }
    parts.push({ name: "butt", s: -SHORT / 2, svg: S(butt, { tone: "hi", inner: L(faces(S0, 0), { tone: "faint" }) + end }) });
    for (const s of BANDS) {                                     // forged hoops, each with two bolts
      const b = sleeve(loop(s - 1.5, 0.25), loop(s + 1.5, 0.25));
      parts.push({ name: "hoop", s, hoop: 1, svg: S(b, { tone: "mid" }) + D([pt(s, HALF(s) * 0.55, BEAM_Y + 0.25), pt(s, -HALF(s) * 0.55, BEAM_Y + 0.25)], { size: 0.6, tone: "hi" }) });
    }
    for (const [s0, s1, count] of [[101, 106, 6], [118, 123, 7]]) { // rope whipping
      let d = "";
      for (let i = 0; i <= count; i++) {
        const s = s0 + ((s1 - s0) * i) / count, h = HALF(s) + 0.3, y = BEAM_Y + 0.3;
        for (const j of [1, -1]) if (dot3([n[0] * j, 0, n[2] * j], V) > 0.02) d += seg(pt(s, j * h, -y), pt(s, j * h, y));
        d += seg(pt(s, -h, y), pt(s, h, y));
      }
      parts.push({ name: "whipping", s: (s0 + s1) / 2, hoop: 1, svg: S(sleeve(loop(s0 - 0.3, 0.3), loop(s1 + 0.3, 0.3)), { tone: "mid", inner: L(d, { tone: "lo" }) }) });
    }
    // the trigger pin through the beam
    const pinF = G.frameOf(pt(PIN_S, 0, 0), [0, 1, 0], [1, 0, 0], [0, 0, -1]);
    parts.push({ name: "pin", s: PIN_S, hoop: 2, svg: S(G.disc(BEAM_Y, BEAM_Y + 0.8, 2, pinF, P, { steps: 18 }), { tone: "mid" }) + S(G.disc(BEAM_Y + 0.8, 11.4, 1, pinF, P, { steps: 14 }), { tone: "hi" }) });
    // axle cheek plate with its bolt circle
    const C = G.frameOf(o, [0, 1, 0], u, mul3(n, -1));
    const cheek = S(G.disc(BEAM_Y, BEAM_Y + 1, 8.6, C, P, { steps: 40 }), { tone: "mid" }) + L(G.circleOf(C, BEAM_Y + 1, 5.6, P, 32), { tone: "lo" }) + k.dotsSvg(G.dotsOf(C, BEAM_Y + 1, 7.1, 8, P, { all: true }), { size: 0.6, tone: "hi" });
    parts.push({ name: "cheek", s: 0, hoop: 3, svg: cheek });
    // release finger: a tapered iron prong on the tip, bent forward by the pin angle
    const f = a - (pin * Math.PI) / 180, fu = [Math.cos(f), 0, Math.sin(f)], fn = [-Math.sin(f), 0, Math.cos(f)];
    const T = pt(LONG, 0, 0), fp = (s, h, y) => add3(T, add3(add3(mul3(fu, s), mul3(fn, h)), [0, y, 0]));
    const fl = (s, r) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => fp(s, j * r, i * r));
    const socket = S(sleeve(loop(LONG - 5, 0.6), loop(LONG + 1.2, 0.5), [false, true]), { tone: "mid" }) + D([pt(LONG - 2, 0, BEAM_Y + 0.55)], { size: 0.6, tone: "hi" });
    const prong = S(hexa(fl(0.5, 1.15), fl(11, 0.55)), { tone: "hi" });
    parts.push({ name: "finger", s: LONG, hoop: 4, svg: dot3(fu, V) > 0 ? socket + prong : prong + socket });
    parts.sort((p, q) => (p.hoop ? 1 : 0) - (q.hoop ? 1 : 0) || (p.s - q.s) * Math.sign(along || 1));
    const poly = [pt(S0, -5.6, 0), pt(LONG + 9, -2.6, 0), pt(LONG + 9, 2.6, 0), pt(S0, 5.6, 0)].map((p) => [p[0], p[2]]);
    return { item: { name: "beam", parts, u, poly, y0: -BEAM_Y, y1: BEAM_Y, svg: parts.map((p) => p.svg).join("") }, pt, tip: T, finger: fp };
  }

  // ---- the counterweight: two iron straps, a yoke and a planked box of stones
  const BW = 16.5, BD = 17, BH0 = 30, BH1 = 61;                  // half-length, half-depth, top and bottom (from the hinge)
  const rand = (i) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const ROCKS = [];
  for (let gx = 0; gx < 5; gx++) for (let gy = 0; gy < 5; gy++) ROCKS.push({ x: -11.2 + gx * 5.6 + (rand(gx * 9 + gy) - 0.5) * 2.4, y: -11.6 + gy * 5.8 + (rand(gx + gy * 7 + 40) - 0.5) * 2.4, z: rand(gx * 3 + gy * 5 + 80) * 1.6, r: 3.1 + rand(gx * 5 + gy + 9) });
  const rockCache = new Map();
  function rockSvg(r) {
    const key = Math.round(r * 4) / 4;
    if (!rockCache.has(key)) rockCache.set(key, S(G.sphereOf([0, 0, 0], key, P, { steps: 22 }), { tone: "mid" }));
    return rockCache.get(key);
  }
  const ORIGIN = at([0, 0, 0]);
  const moveTo = (p) => { const q = at(p); return `translate(${(q[0] - ORIGIN[0]).toFixed(2)} ${(q[1] - ORIGIN[1]).toFixed(2)})`; };

  function weightItems(hinge, h, tonnes) {
    const d = [Math.cos(h), 0, Math.sin(h)], e = [-Math.sin(h), 0, Math.cos(h)];   // d runs down the hanger; e is forward when it hangs still
    const o = [hinge[0] * U, 0, AX + hinge[1] * U];
    const pt = (s, x, y) => [o[0] + d[0] * s + e[0] * x, y, o[2] + d[2] * s + e[2] * x];
    const loop = (s, x0, x1, y0, y1) => [pt(s, x0, y0), pt(s, x1, y0), pt(s, x1, y1), pt(s, x0, y1)];
    const poly = (s0, s1, x) => [pt(s0, -x, 0), pt(s0, x, 0), pt(s1, x, 0), pt(s1, -x, 0)].map((p) => [p[0], p[2]]);
    const items = [];
    const F = G.frameOf(o, [0, 1, 0], [1, 0, 0], [0, 0, -1]);
    for (const j of [-1, 1]) {
      const y0 = j > 0 ? 4.6 : -6.2, y1 = j > 0 ? 6.2 : -4.6;
      const strap = S(hexa(loop(-3, -2.2, 2.2, y0, y1), loop(27, -2.2, 2.2, y0, y1)), { tone: "hi", inner: j > 0 ? L(seg(pt(-3, -1.2, y1), pt(27, -1.2, y1)) + seg(pt(-3, 1.2, y1), pt(27, 1.2, y1)), { tone: "faint" }) : "" });
      const hub = S(G.disc(j > 0 ? 6.2 : -7.6, j > 0 ? 7.6 : -6.2, 3.1, F, P, { steps: 24 }), { tone: "mid" }) + (j > 0 ? L(G.circleOf(F, 7.6, 1.5, P, 20), { tone: "mid" }) : "");
      items.push({ name: "strap" + j, poly: poly(-3, 24.9, 2.4), y0: j > 0 ? 4.6 : -7.6, y1: j > 0 ? 7.6 : -4.6, svg: j > 0 ? strap + hub + D([pt(8, 0, y1), pt(20, 0, y1)], { size: 0.6, tone: "hi" }) : hub + strap });
      const link = S(G.disc(j > 0 ? BEAM_Y : -4.6, j > 0 ? 4.6 : -BEAM_Y, 2, F, P, { steps: 18 }), { tone: "mid" });
      items.push({ name: "link" + j, poly: poly(-2, 2, 2), y0: j > 0 ? BEAM_Y : -4.6, y1: j > 0 ? 4.6 : -BEAM_Y, svg: link });
    }
    // yoke: an oak bar across the box that the straps carry
    const yoke = hexa(loop(25, -3.4, 3.4, -BD - 2, BD + 2), loop(BH0, -3.4, 3.4, -BD - 2, BD + 2));
    items.push({ name: "yoke", poly: poly(25, BH0, 3.4), y0: -BD - 2, y1: BD + 2, svg: S(yoke, { tone: "hi" }) + D([pt(27.5, 0, BD + 2)], { size: 0.8, tone: "hi" }) });
    const X = BW, Y = BD, body = hexa(loop(BH0, -X, X, -Y, Y), loop(BH1, -X, X, -Y, Y));
    const vis = (nor) => dot3(nor, V) > 0.01;
    let planks = "";
    const xFace = vis(e) ? X : vis(mul3(e, -1)) ? -X : 0;
    for (const s of [37.5, 45, 52.5]) planks += seg(pt(s, -X, Y), pt(s, X, Y)) + (xFace ? seg(pt(s, xFace, -Y), pt(s, xFace, Y)) : "");
    let svg = S(body, { tone: "hi", inner: L(planks, { tone: "lo" }) });
    if (vis(mul3(d, -1))) {                                       // looking into the open top
      const t = 2, rim = loop(BH0, -X + t, X - t, -Y + t, Y - t).map(at);
      const id = `${uid}-rim`, fill = Math.min(1, Math.max(0, (tonnes - 1) / 5)), level = BH0 + 1 + (1 - fill) * 20 + Math.max(0, 1 - tonnes) * 12;
      const floor = loop(level + 2, -X + t, X - t, -Y + t, Y - t).map(at), mouth = k.pathOf(rim, true);
      const wall = (i, j, shade) => `<path class="iso-shade" data-shade="${shade}" d="${k.pathOf([rim[i], rim[j], floor[j], floor[i]], true)}"/>`;
      const corner = xFace >= 0 ? 0 : 1;
      let well = `<clipPath id="${id}"><path d="${mouth}"/></clipPath><path class="tr-well" d="${mouth}"/><g clip-path="url(#${id})">` + wall(0, 1, 2) + wall(corner, corner ? 2 : 3, 1) + L(k.pathOf([rim[corner], floor[corner]]), { tone: "lo" });
      const rocks = ROCKS.map((r) => ({ r: r.r, p: pt(level + 1.6 - r.z - (1 - Math.hypot(r.x / 15, r.y / 16)) * 2.2, r.x, r.y) })).sort((p, q) => dot3(p.p, V) - dot3(q.p, V));
      well += rocks.map(({ r, p }) => `<g transform="${moveTo(p)}">${rockSvg(r)}</g>`).join("") + "</g>";
      svg += well + L(mouth, { tone: "mid" });
    }
    // iron stirrups down the near face and the end
    const ROWS = [34, 41.5, 49, 57];
    for (const x of [-9, 9]) svg += S(hexa(loop(BH0, x - 1.3, x + 1.3, Y, Y + 0.7), loop(BH1, x - 1.3, x + 1.3, Y, Y + 0.7)), { tone: "mid" }) + D(ROWS.map((s) => pt(s, x, Y + 0.7)), { size: 0.6, tone: "hi" });
    if (xFace) for (const y of [-9, 9]) {
      const out = xFace + Math.sign(xFace) * 0.7, a = Math.min(xFace, out), b = Math.max(xFace, out);
      svg += S(hexa(loop(BH0, a, b, y - 1.3, y + 1.3), loop(BH1, a, b, y - 1.3, y + 1.3)), { tone: "mid" }) + D(ROWS.map((s) => pt(s, out, y)), { size: 0.6, tone: "hi" });
    }
    items.push({ name: "box", poly: poly(BH0, BH1, X + 0.7), y0: -Y, y1: Y + 0.7, svg });
    return items;
  }

  // ---- sling, pouch and stone
  const ropeSvg = (d, w = 2) => `<path class="tr-rope" style="stroke-width:${w}" d="${d}"/><path class="tr-rope-in" style="stroke-width:${Math.max(0.7, w - 1.1)}" d="${d}"/>`;
  const RB = M.rStone * U;
  let stonePaths = "";
  function stoneSvg(p) {
    stonePaths ||= S(G.sphereOf([0, 0, 0], RB, P, { steps: 40 }), { tone: "hi", lit: true });
    return `<g class="tr-stone" transform="${moveTo(p)}">${stonePaths}</g>`;
  }
  function pouchSvg(c, dir, stone) {                              // a leather strap round the side of the stone away from the tip
    const R = RB + 0.35, span = 1.85, n = 12, back = [], front = [];
    const q = (i, y) => { const g = dir - span + (2 * span * i) / n; return [c[0] + Math.cos(g) * R, c[1] + y, c[2] + Math.sin(g) * R]; };
    for (let i = 0; i < n; i++) {
      const g = dir - span + (2 * span * (i + 0.5)) / n;
      const quad = k.pathOf([q(i, -2), q(i + 1, -2), q(i + 1, 2), q(i, 2)].map(at), true);
      (Math.cos(g) * V[0] + Math.sin(g) * V[2] > 0 ? front : back).push(quad);
    }
    return `<path class="tr-leather" d="${back.join("")}"/>${stone}<path class="tr-leather" d="${front.join("")}"/>`;
  }
  function loadedSling(tip, c, f = 1) {
    const dir = Math.atan2(c[2] - tip[2], c[0] - tip[0]), R = RB + 0.35;
    const side = (j) => [c[0] + Math.cos(dir + j * 1.85) * R, c[1], c[2] + Math.sin(dir + j * 1.85) * R];
    const n = [-Math.sin(dir), Math.cos(dir)];
    const cords = [-1, 1].map((j) => ropeSvg(k.pathOf([at(lerp(side(j), [tip[0], 1.5 * j, tip[2]], f)), at(side(j))]), 1.9)).join("");
    return [
      { name: "cords", poly: [[tip[0] - n[0], tip[2] - n[1]], [c[0] - n[0] * 3, c[2] - n[1] * 3], [c[0] + n[0] * 3, c[2] + n[1] * 3], [tip[0] + n[0], tip[2] + n[1]]], y0: -2, y1: 2, svg: cords },
      { name: "stone", poly: rect(c[0] - RB, c[0] + RB, c[2] - RB, c[2] + RB), y0: -RB, y1: RB, svg: pouchSvg(c, dir, stoneSvg(c)) },
    ];
  }
  function smoothPath(pts) {                                      // Catmull-Rom through screen points
    const f = (v) => v.toFixed(1);
    let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], e = pts[Math.min(pts.length - 1, i + 2)];
      d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
    }
    return d;
  }
  function openSling(nodes, y) {                                  // nodes in model metres, tip first; the pouch is the middle
    const pts = nodes.map((p) => at(W(p, y))), m = (pts.length - 1) / 2, end = pts[pts.length - 1];
    return ropeSvg(smoothPath(pts), 1.9) + ropeSvg(smoothPath(pts.slice(m - 1, m + 2)), 4.4).replace('tr-rope-in', 'tr-rope-in tr-pouch') + `<circle class="tr-ring" cx="${end[0].toFixed(1)}" cy="${end[1].toFixed(1)}" r="2.1"/>`;
  }

  // ---- fixed parts that the swing passes in front of or behind
  const axleF = acrossY(0, AX);
  const oct = (x, z, r) => Array.from({ length: 8 }, (_, i) => [x + r * Math.cos((i * Math.PI) / 4), z + r * Math.sin((i * Math.PI) / 4)]);
  const axleBit = (y0, y1) => ({ name: `axle${y0}`, poly: oct(0, AX, 4), y0, y1, svg: S(G.disc(y0, y1, 4, axleF, P, { steps: 28 }), { tone: "hi" }) });
  const DIP = (M.H - 0.95) / M.long, SHARE = PIN_S / LONG;
  const TX = -Math.sqrt(1 - DIP * DIP) * PIN_S, TZ = AX - DIP * LONG * SHARE;   // the trigger pin when cocked
  const TROUGH = { x0: -92, x1: 34 };
  const FIXED = [
    axleBit(-20, -BEAM_Y), axleBit(BEAM_Y + 1, 8), axleBit(8, 20),
    { name: "rail", poly: rect(TROUGH.x0, TROUGH.x1, 6, 12), y0: 5.4, y1: 7.6, svg: box3(TROUGH.x0, TROUGH.x1, 5.4, 7.6, 6, 12, { tone: "mid" }) + D([-84, -56, -28, 0, 26].map((x) => [x, 7.6, 9]), { size: 0.6, tone: "mid" }) },
    { name: "foot", poly: rect(TX - 10, TX + 2, 6, 8), y0: 8.4, y1: 14.6, svg: box3(TX - 10, TX + 2, 8.4, 14.6, 6, 8, { tone: "mid" }) + D([[TX - 8.8, 13.9, 8], [TX + 0.8, 13.9, 8]], { size: 0.6, tone: "hi" }) },
    { name: "post", poly: [[TX - 8, 8], [TX, 8], [TX - 2, 21], [TX - 6, 21]], y0: 12, y1: 13.6, svg: S(slabY([[TX - 8, 8], [TX, 8], [TX - 2, 21], [TX - 6, 21]], 12, 13.6), { tone: "mid" }) },
  ];
  function hookItems(open) {                                      // the trigger: a hook over the beam's pin, tipped back to fire
    const c = Math.cos(open), s = Math.sin(open), ox = TX - 4, oz = 17;
    const r = ([x, z]) => [ox + x * c - z * s, oz + x * s + z * c];
    const up = TZ - oz;
    const shank = S(slabY([[-1.6, -3], [1.6, -3], [1.2, up + 3.6], [-1.6, up + 3.6]].map(r), 9, 11.4), { tone: "hi" });
    const beak = S(slabY([[1.2, up + 1.15], [5.4, up + 1.15], [4.4, up + 3], [1.2, up + 3.6]].map(r), 9, 11.4), { tone: "hi" });
    const boss = S(G.disc(13.6, 14.6, 1.7, acrossY(ox, oz), P, { steps: 16 }), { tone: "mid" });
    return [
      { name: "hook", poly: [[-2, -3], [5.4, -3], [5.4, up + 3.6], [-2, up + 3.6]].map(r), y0: 9, y1: 11.9, svg: shank + beak },
      { name: "boss", poly: rect(ox - 2, ox + 2, 15, 19), y0: 14.6, y1: 14.7, svg: boss },
    ];
  }

  // st: { a, h, pin, tonnes, hook, stone } or with { nodes, y } once the sling has let go
  function movers(st) {
    const beam = beamItem(st.a, st.pin);
    const hinge = [-M.short * Math.cos(st.a), -M.short * Math.sin(st.a)];
    const items = [...FIXED, beam.item, ...hookItems(st.hook), ...weightItems(hinge, st.h, st.tonnes)];
    if (st.stone) items.push(...loadedSling(beam.tip, W(st.stone)));
    if (st.nodes) {
      const w = st.nodes.map((p) => W(p, st.y)), xs = w.map((p) => p[0]), zs = w.map((p) => p[2]);
      items.push({ name: "rope", poly: rect(Math.min(...xs), Math.max(...xs) + 0.1, Math.min(...zs), Math.max(...zs) + 0.1), y0: 7.9, y1: 8, svg: openSling(st.nodes, st.y) });
    }
    if (st.list) return items;
    return ordered(items).map((i) => i.svg).join("");
  }

  // ---- the winch on the near side, whose wheel turns
  const WINCH = { x: -92, z: 19, y0: 38, y1: 52, r: 4.6 };
  const winchF = acrossY(WINCH.x, WINCH.z);
  function rimSvg() {                                             // a true open ring: fill cut by its bore, then the far wall seen through it
    const ring = S(G.disc(57.4, 59, 12.6, winchF, P, { steps: 56 }), { tone: "hi" });
    const bore = G.circleOf(winchF, 59, 10.4, P, 56), back = G.circleOf(winchF, 57.4, 10.4, P, 56), disc = G.circleOf(winchF, 59, 16, P, 8);
    return `<clipPath id="${uid}-bore"><path clip-rule="evenodd" d="${k.pathOf([[-50, -50], [2000, -50], [2000, 2000], [-50, 2000]], true)}${bore}"/></clipPath><clipPath id="${uid}-bore-in"><path d="${bore}"/></clipPath><g clip-path="url(#${uid}-bore)">${ring}</g><g clip-path="url(#${uid}-bore-in)">${L(back, { tone: "hi" })}</g>${L(bore, { tone: "hi" })}`;
  }
  function wheelSvg(turn) {
    let svg = rimSvg();
    const arm = (g) => {
      const c = Math.cos(g), s = Math.sin(g), r = (a, b) => [WINCH.x + a * c - b * s, WINCH.z + a * s + b * c];
      return S(slabY([r(-16.5, -0.8), r(16.5, -0.8), r(16.5, 0.8), r(-16.5, 0.8)], 59, 60.4), { tone: "hi" });
    };
    svg += arm(turn) + arm(turn + Math.PI / 3) + arm(turn + (2 * Math.PI) / 3);
    return svg + S(G.disc(60.4, 62, 3, winchF, P, { steps: 24 }), { tone: "mid" }) + L(G.circleOf(winchF, 62, 1.4, P, 18), { tone: "mid" });
  }
  const DRUM_AT = [WINCH.x + 2.4, 43, WINCH.z + 4];
  const REST_AT = [-76, 33, 0.8];                                 // where the loose end of the winch rope lies
  const ringAt = (a) => [Math.cos(a) * RING_S, BEAM_Y + 1, AX + Math.sin(a) * RING_S];
  function winchRope(to, slack) {                                 // [behind the near frame, in front of it]
    const pts = [];
    for (let i = 0; i <= 14; i++) { const t = i / 14, p = lerp(DRUM_AT, to, t); p[2] = Math.max(0.7, p[2] - slack * Math.sin(Math.PI * t) * 16); pts.push(p); }
    const cut = pts.findIndex((p) => p[1] < 24), near = cut < 0 ? pts : pts.slice(0, cut + 1), far = cut < 0 ? [] : pts.slice(cut);
    const e = at(to), eye = `<circle class="tr-ring" cx="${e[0].toFixed(1)}" cy="${e[1].toFixed(1)}" r="2.2"/>`;
    return [far.length > 1 ? ropeSvg(smoothPath(far.map(at)), 1.8) + eye : far.length ? eye : "", ropeSvg(smoothPath(near.map(at)), 1.8) + (far.length ? "" : eye)];
  }

  // ---- range rule along the front edge
  const RULE = { x0: -100, k: 0.5, y: 66 };
  const ruleX = (m) => RULE.x0 + Math.max(0, Math.min(310, m)) * RULE.k;
  function markerSvg(m) {
    const x = ruleX(m), ring = (z) => [[x - 2.6, 65, z], [x + 2.6, 65, z], [x + 2.6, 73, z], [x - 2.6, 73, z]];
    return S(hexa(ring(0.8), ring(3.4)), { tone: "hi", inner: L(seg([x, 65, 3.4], [x, 73, 3.4], [x, 73, 0.8]), { tone: "hi" }) });
  }

  return { nearer, shadowOf, apart, hookItems, weightItems, loadedSling, beamItem, rockSvg, moveTo, axleF, BH0, BW, BD, U, AX, V, at, S, L, D, seg, W, hexa, timber, box3, slabY, acrossY, ordered, rect, movers, wheelSvg, winchRope, WINCH, winchF, DRUM_AT, REST_AT, ringAt, markerSvg, ruleX, RULE, stoneSvg, RB, TROUGH, TX, TZ, smoothPath, BEAM_Y, RING_S };
}
