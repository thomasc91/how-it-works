// The parts that stay still, and the riders. Everything is drawn from the same model as the moving parts.
export function makeScene(k, G, P, MODEL, T) {
  const { M, RISE, SPAN, ENDS, COMB, FLOOR } = MODEL, { at, S, L, D, seg, line, slab, box, band, between, DECK, PIT, deckAt, pitAt, XL, XR, Y, W, U, world, SAFE, SLOPE } = T, TAU = Math.PI * 2;
  const GROUND = -960, BASE = { x: -800, y: -700, w: SPAN + 1600, d: 1640, r: 110 };
  const plan = (q) => ({ x: q.x * U, y: q.y * U, w: q.w * U, d: q.d * U, r: q.r * U });
  const face = (pts, cls, edge = "") => `<path class="${cls}" d="${line(pts.map((p) => at(...p)), true)}"/>${edge}`;
  const frame = (o, a) => G.frameAlong(world(o), a), yAxis = (x, z, y = 0) => G.frameOf(world([x, y, z]), [0, 1, 0], [1, 0, 0], [0, 0, 1]);
  const disc = (x, z, y0, y1, r, style, opt) => S(G.disc(y0 * U, y1 * U, r * U, yAxis(x, z), P, opt), style);

  // ---- the board it stands on
  function base() {
    const b = plan(BASE), z = GROUND * U, out = [`<path class="iso-halo" d="${k.haloOf(b, z - 8, 6, P)}"/>`];
    const feet = k.corners(b, 14).sort((p, q) => k.depthOf([...p, 0], P) - k.depthOf([...q, 0], P));
    for (const [x, y] of feet) out.push(S(k.cylinder(x, y, 7, z - 9, 3, P, 32), { tone: "mid" }));
    out.push(S(k.slabOf(b, z - 6, 6, P, 10, 1.2), { tone: "mid", inner: L(k.sideSeam(b, z - 4.4, P, 10), "faint") }), L(k.planOutline(k.insetPlan(b, 2.4), z, P), "faint"));
    const c = k.corners(b, 6); out.push(L(c.map(([x, y]) => k.ring(x, y, 1.7, z, P, 18)).join(""), "lo"), k.dotsSvg(c.map(([x, y]) => at(x / U, y / U, GROUND)), { size: 1.1 }));
    // a ruler, in metres
    const ry = 790, r = plan({ x: -150, y: ry, w: 5480, d: 90, r: 12 });
    out.push(S(k.slabOf(r, z, 0.4, P, 4), { tone: "lo", crease: "none" }));
    let minor = "", major = ""; const top = GROUND + 8;
    for (let i = 0; i <= 50; i++) { const x = i * 100, d = seg([x, ry + 4, top], [x, ry + (i % 10 ? (i % 5 ? 24 : 36) : 52), top]); if (i % 10) minor += d; else major += d; }
    out.push(L(minor, "lo"), L(major, "mid"));
    for (let i = 0; i <= 5; i++) out.push(k.faceTextSvg(k.topMatrix([(i * 1000 + 20) * U, (ry + 82) * U], top * U, P, "x"), i === 5 ? "5 m" : String(i), { size: 4.6, tone: "mid" }));
    return out.join("");
  }
  // legs under the raised end
  const LEGS = [[4250, 4390], [5230, 5370]];
  function leg([x0, x1], y0, y1) {
    const z = Math.min(pitAt(x0), pitAt(x1)) - 50;
    return box(x0 - 60, x1 + 60, y0 - 25, y1 + 25, GROUND, GROUND + 26, { tone: "mid" }) + D([[x0 - 36, y1, GROUND + 26], [x1 + 36, y1, GROUND + 26]], { tone: "hi" }) +
      box(x0, x1, y0, y1, GROUND + 26, z - 24, { inner: L(seg([x0 + 34, y1, GROUND + 26], [x0 + 34, y1, z - 24]) + seg([x1 - 34, y1, GROUND + 26], [x1 - 34, y1, z - 24]), "lo") }) + box(x0 - 50, x1 + 50, y0 - 20, y1 + 20, z - 24, z, { tone: "mid" });
  }
  function under() {
    const out = [], yF = [-540, -440], yN = [400, 500], tie = (x0, x1, z) => box(x0, x1, -512, -468, z, z + 70, {});
    for (const l of [...LEGS].reverse()) out.push(leg(l, ...yF));
    const z = pitAt(5300) - 50;
    // cross-bracing between the back legs
    const a = [LEGS[0][1], GROUND + 160], b = [LEGS[1][0], z - 160], bar = (p, q, y) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [-(q[1] - p[1]) / l * 22, (q[0] - p[0]) / l * 22]; return slab([[p[0] + n[0], p[1] + n[1]], [p[0] - n[0], p[1] - n[1]], [q[0] - n[0], q[1] - n[1]], [q[0] + n[0], q[1] + n[1]]], y - 8, y + 8, {}); };
    out.push(bar([a[0], b[1]], [b[0], a[1]], -500), bar(a, b, -478), disc((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, -470, -462, 34, { tone: "mid" }));
    // controller cabinet
    const cx = [2950, 3620], cy = [-230, 190], top = -150;
    const cz = (f) => GROUND + 40 + (top - GROUND - 40) * f;
    const door = (x0, x1) => L(line([[x0, cz(0.06)], [x1, cz(0.06)], [x1, cz(0.95)], [x0, cz(0.95)]].map(([x, zz]) => at(x, cy[1], zz)), true), "lo");
    let vents = ""; for (let i = 0; i < 5; i++) { const zz = cz(0.14) + i * 26; vents += line([[cx[0] + 90, zz], [cx[0] + 250, zz], [cx[0] + 250, zz + 10], [cx[0] + 90, zz + 10]].map(([x, q]) => at(x, cy[1], q)), true); }
    const handle = [cx[0] + 352, cz(0.5)];
    out.push(box(cx[0] + 30, cx[1] - 30, cy[0] + 30, cy[1] - 30, GROUND, GROUND + 40, { tone: "lo" }));
    out.push(box(cx[0], cx[1], cy[0], cy[1], GROUND + 40, top, { tone: "mid", inner: door(cx[0] + 28, cx[0] + 325) + door(cx[0] + 341, cx[1] - 28) + L(vents, "lo") + L(line([[0, -50], [26, -50], [26, 50], [0, 50]].map(([x, q]) => at(handle[0] + x + 12, cy[1], handle[1] + q)), true), "mid") }));
    for (const [i, name] of ["up", "stop", "down"].entries()) { const x = cx[0] + 430 + i * 84, zz = cz(0.8); out.push(disc(x, zz, cy[1], cy[1] + 12, 32, { tone: "mid" }, { steps: 28 }), `<path class="es-lamp" data-lamp="${name}" d="${G.circleOf(yAxis(x, zz), (cy[1] + 12) * U, 21 * U, P, 28)}"/>`); }
    // conduit from the cabinet up into the pit
    const px = cx[0] + 160, py = -20, pz = pitAt(px) - 52;
    out.push(S(G.disc(0, (pz - top) * U, 22 * U, frame([px, py, top], [0, 0, 1]), P, { steps: 24 }), { tone: "mid" }), S(G.disc(0, 26 * U, 38 * U, frame([px, py, top], [0, 0, 1]), P, { steps: 24 }), { tone: "mid" }));
    for (const l of [...LEGS].reverse()) out.push(leg(l, ...yN));
    return out.join("");
  }
  // pads under the low end
  const pads = () => [1000, -420].map((x) => box(x - 90, x + 90, 380, 520, GROUND, PIT[0][1] - 50, { tone: "mid" })).join("");

  // ---- the open box: back wall, floor and the far end, with the truss that carries it all
  const BEAM = 50;
  const body = (lo = 0, hi = 0) => [...PIT.map(([x, z]) => [x, z + lo]), ...[...DECK].reverse().map(([x, z]) => [x, z + hi])];
  function shell() {
    const y = -Y.out, out = [], skin = body(0, -20);
    out.push(slab(body(-BEAM, -20), -Y.skin, y, { tone: "mid", face: 'class="es-back"' }));
    let joints = ""; for (const x of [640, 1960, 3280, 4600]) joints += seg([x, y, pitAt(x)], [x, y, deckAt(x) - 20]);
    out.push(L(joints, "lo"));
    // floor pan
    for (const [a, b] of [[2, 3], [1, 2], [0, 1]]) { const p = PIT[a], q = PIT[b]; out.push(face([[p[0], y, p[1]], [q[0], y, q[1]], [q[0], 500, q[1]], [p[0], 500, p[1]]], "es-pan")); }
    out.push(L([1, 2].map((i) => seg([PIT[i][0], y, PIT[i][1]], [PIT[i][0], 500, PIT[i][1]])).join("") + seg([PIT[0][0], y, PIT[0][1]], [PIT[0][0], 500, PIT[0][1]]) + line(PIT.map(([x, z]) => at(x, y, z))), "mid"));
    out.push(slab([[XR, pitAt(XR) - BEAM], [XR + 16, pitAt(XR) - BEAM], [XR + 16, deckAt(XR) - 20], [XR, deckAt(XR) - 20]], -Y.skin, 440, { tone: "mid" }));
    // truss: two chords, posts and diagonals
    const y0 = -552, y1 = -522, hi = -190, posts = []; for (let x = -560; x <= XR; x += 715) posts.push(x);
    const strut = (p, q, w) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [(-(q[1] - p[1]) / l) * w, ((q[0] - p[0]) / l) * w]; return slab([[p[0] + n[0], p[1] + n[1]], [p[0] - n[0], p[1] - n[1]], [q[0] - n[0], q[1] - n[1]], [q[0] + n[0], q[1] + n[1]]], y0 + 4, y1 - 4, {}); };
    posts.forEach((x, i) => { if (i < posts.length - 1) { const u = posts[i + 1]; out.push(strut([x, pitAt(x) + 40], [u, deckAt(u) + hi + 20], 15)); } });
    for (const x of posts) out.push(slab([[x - 22, pitAt(x - 22) + 30], [x + 22, pitAt(x + 22) + 30], [x + 22, deckAt(x + 22) + hi], [x - 22, deckAt(x - 22) + hi]], y0, y1, {}));
    out.push(slab(band(PIT, 0, 56), y0, y1 + 6, {}), slab(band(DECK, hi - 6, hi + 50), y0, y1 + 6, {}));
    return out.join("");
  }
  const nearBeam = () => { const b = slab(band(PIT, -BEAM, 34), 434, 500, { tone: "mid", inner: L(line(between(PIT, XL, XR).map(([x, z]) => at(x, 500, z + 20))) + line(between(PIT, XL, XR).map(([x, z]) => at(x, 500, z - BEAM + 14))), "faint") }); const pts = []; for (let x = XL + 80; x < XR; x += 180) pts.push([x, 500, pitAt(x) - 8]); return b + D(pts, { size: 1 }); };
  const POSTS = [1270, 2610, 3940];
  const postPoly = (x) => [[x - 24, pitAt(x - 24) + 34], [x + 24, pitAt(x + 24) + 34], [x + 24, deckAt(x + 24) - 190], [x - 24, deckAt(x - 24) - 190]];
  const nearPosts = () => POSTS.map((x) => slab(postPoly(x), ...Y.post, { tone: "mid", inner: "" }) + D([0.04, 0.96].map((f) => { const z0 = pitAt(x) + 34, z1 = deckAt(x) - 190; return [x, Y.post[1], z0 + (z1 - z0) * f]; }), { tone: "hi", size: 1 })).join("");

  // arms from the posts to the trailer tracks, passing clear of the chain
  const nearArms = () => [...POSTS.map((x) => [x, MODEL.A, 0]), [POSTS[2], -MODEL.A, 1], [POSTS[0], -MODEL.A, 1]].map(([x, back, below]) => {
    const p = MODEL.upper(MODEL.sAt(x + back)), z = p.z + (below ? MODEL.B - 2 * MODEL.R : -MODEL.B) + T.t1 / Math.cos(p.a), sl = Math.tan(p.a), w = 24;
    return { poly: [[x - w, z - 20 - w * sl], [x + w, z - 20 + w * sl], [x + w, z + w * sl], [x - w, z - w * sl]], y: [Y.trail[0], Y.post[0]] };
  });

  // ---- balustrade: skirt, deck, glass
  const glassTop = T.OVER.slice(1, -1).map(([x, z, n]) => [x - n[0] * 22, z - n[1] * 22]);
  function balustrade(side) {
    const y0 = side * 305, y1 = side * (side < 0 ? 566 : 572), g = side * Y.rail, out = [];
    const deck = slab(band(DECK, -170, 0), Math.min(y0, y1), Math.max(y0, y1), { tone: "mid", inner: L(line(between(DECK, XL, XR).map(([x, z]) => at(x, Math.max(y0, y1), z - 34))), "faint") });
    const z = (x) => deckAt(x), poly = [...glassTop, ...between(DECK, -60 + 22, SPAN + 60 - 22).reverse()];
    let joints = ""; const xs = [-20, 800, 1640, 2480, 3320, 4160, SPAN + 20];
    const topAt = (x) => { let best = -1e9; for (let i = 0; i < glassTop.length - 1; i++) { const [a, b] = [glassTop[i], glassTop[i + 1]]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) best = Math.max(best, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])); } return best; };
    for (const x of xs.slice(1, -1)) for (const o of [-5, 5]) joints += seg([x + o, g, z(x + o)], [x + o, g, topAt(x + o)]);
    let shine = ""; for (const x of [330, 420, 2010, 2100, 2160, 3700, 3790]) { const z0 = z(x), h = topAt(x + 260) - z0; shine += line([[x, z0], [x + (x % 100 ? 26 : 60), z0], [x + 260 + (x % 100 ? 26 : 60), topAt(x + 260 + (x % 100 ? 26 : 60))], [x + 260, topAt(x + 260)]].map(([a, b]) => at(a, g, b)), true); }
    const glass = `<path class="es-glass" d="${line(poly.map(([x, q]) => at(x, g, q)), true)}"/><path class="es-shine" d="${shine}"/>` + L(joints, "lo") + `<path class="iso-line" data-tone="mid" d="${line(poly.map(([x, q]) => at(x, g, q)), true)}"/>`;
    const shoe = slab(band(DECK, 0, 26, -38, SPAN + 38), g - 24, g + 24, { tone: "mid" });
    const inlet = [-60, SPAN + 60].map((x) => slab([[x - 46, z(x)], [x + 46, z(x)], [x + 40, z(x) + 62], [x - 40, z(x) + 62]], g - 58, g + 58, { ...T.DARKFACE })).join("");
    return { deck: deck + shoe, glass, inlet, rail: T.handrail(side) };
  }

  // ---- floor plates with their combs
  const floorPoly = (end) => { const low = end === "low", up = low ? 0 : RISE, e = low ? COMB.low : COMB.high, o = low ? -1 : 1, x1 = low ? XL : XR; return [[x1, up + 36], [x1, up + FLOOR], [e + o * 120, up + FLOOR], [e, up + 14], [e, up + 4], [e + o * 100, up + 36]]; };
  const floorPolys = (end) => { const p = floorPoly(end); return [[p[0], p[1], p[2], p[5]], [p[2], p[3], p[4], p[5]]]; };   // the plate and its comb, each convex
  function floor(end) {
    const low = end === "low", up = low ? 0 : RISE, e = low ? COMB.low : COMB.high, o = low ? -1 : 1, out = [], poly = floorPoly(end);
    const z = up + FLOOR, plates = low ? [[XL + 14, -190], [-180, e - 134]] : [[e + 134, SPAN + 190], [SPAN + 200, XR - 14]];
    let ribs = "";
    const deckSvg = slab(poly, -298, W, { tone: "mid" });
    out.push(deckSvg);
    for (const [a, b] of plates) { out.push(L(line([[a, -284], [b, -284], [b, W - 14], [a, W - 14]].map(([x, y]) => at(x, y, z)), true), "lo")); for (let y = -270; y < W - 20; y += 22) ribs += seg([a, y, z], [b, y, z]); }
    out.push(L(ribs, "faint"));
    for (const [a, b] of plates) { const c = (a + b) / 2; for (const y of [-200, 200]) out.push(`<path class="es-lift" d="${line([[c - 34, y - 12], [c + 34, y - 12], [c + 34, y + 12], [c - 34, y + 12]].map(([x, q]) => at(x, q, z)), true)}"/>`); }
    // the comb: yellow, with teeth that sit in the grooves of the treads
    const n = 17, tip = (y) => at(e - o * 26, y, up + 5), root = (y) => at(e, y, up + 14), teeth = [];
    for (let i = 0; i < n; i++) { const y = -W + 24 + ((2 * W - 48) * i) / (n - 1); teeth.push(root(y - 11), tip(y - 3), tip(y + 3), root(y + 11)); }
    const strip = [...teeth, at(e, W, up + 14), at(e + o * 74, W, up + 14 + ((FLOOR - 14) * 74) / 120), at(e + o * 74, -298, up + 14 + ((FLOOR - 14) * 74) / 120), at(e, -298, up + 14)];
    out.push(`<path fill="${SAFE}" d="${line(strip, true)}"/><path class="iso-line" data-tone="mid" d="${line(strip, true)}"/>`);
    return out.join("");
  }

  // ---- shafts, motor and gearbox, inside the loop
  const shaft = (end) => { const [x, z] = ENDS[end]; return disc(x, z, -380, 350, 45, { tone: "mid" }, { steps: 36 }) + disc(x, z, 150, 350, 62, { tone: "mid" }, { steps: 36 }); };
  const cap = (end, y0, y1, r) => { const [x, z] = ENDS[end]; return disc(x, z, y0, y1, r, { tone: "mid" }, { steps: 36 }) + D(Array.from({ length: 6 }, (_, i) => [x + r * 0.7 * Math.cos((i * TAU) / 6), y1, z + r * 0.7 * Math.sin((i * TAU) / 6)]), { tone: "hi", size: 0.9 }); };
  const DRIVE = { box: [T.GB[0] - 135, T.GB[0] + 135, T.GB[1] - 120, T.GB[1] + 118], tilt: Math.PI + (M.incline * Math.PI) / 180 };
  const DA = DRIVE.tilt, dir = [Math.cos(DA), 0, Math.sin(DA)], n = [Math.sin(DA), 0, -Math.cos(DA)], p = (s, h, y = 0) => [T.GB[0] + dir[0] * s + n[0] * h, y, T.GB[1] + 50 + dir[2] * s + n[2] * h];
  // the motor line as plain blocks, for the check
  const driveShapes = () => [["motor", 360, 800, -122, 122, [-122, 122]], ["brake", 150, 362, -88, 112, [-88, 88]], ["terminal box", 480, 610, -20, 70, [100, 178]], ["motor bed", 60, 790, -158, -138, [-170, 170]], ["cross-beam", 660, 740, -184, -158, [-520, 300]], ["cross-beam", 90, 170, -184, -158, [-520, 300]]].map(([name, s0, s1, h0, h1, y]) => [name, [p(s0, h0), p(s1, h0), p(s1, h1), p(s0, h1)].map(([x, , z]) => [x, z]), y]);
  function drive() {
    const [gx, gz] = T.GB, F = G.frameOf(world(p(0, 0)), dir, [0, 1, 0], n);
    const ring = (s0, s1, r, style, opt) => S(G.disc(s0 * U, s1 * U, r * U, F, P, opt), style), out = [];
    // two cross-beams and the bed
    const bed = (s0, s1, h0, h1, y0, y1, st) => slab([p(s0, h0), p(s1, h0), p(s1, h1), p(s0, h1)].map(([x, , z]) => [x, z]), y0, y1, st);
    for (const s of [700, 130]) out.push(bed(s - 40, s + 40, -184, -158, -520, 300, { tone: "mid" }));
    out.push(bed(60, 790, -158, -138, -170, 170, { tone: "mid" }), D([100, 340, 560, 750].map((s) => p(s, -138, 152)), { tone: "hi" }));
    // motor: ribbed body, end bells, fan cover, terminal box
    out.push(bed(430, 690, -138, -100, -100, 100, { tone: "mid" }));
    out.push(S(G.solidOf([[690, 118], [740, 118], [770, 102, 1], [798, 88]].map(([s, r, c]) => [s * U, r * U, c]), F, P), { tone: "hi" }));
    out.push(S(G.disc(400 * U, 690 * U, 122 * U, F, P, { steps: 64 }), { tone: "hi", inner: k.fadedSvg(G.ribsOf(F, 412 * U, 678 * U, 122 * U, 40, P, { fade: [0.05, 0.4], seams: true }), { tone: "mid" }) }));
    out.push(S(G.solidOf([[360, 80], [378, 108, 1], [400, 118]].map(([s, r, c]) => [s * U, r * U, c]), F, P), { tone: "hi" }));
    out.push(bed(480, 610, -20, 70, 100, 178, { tone: "hi", inner: L(line([[492, -8], [598, -8], [598, 58], [492, 58]].map(([s, h]) => { const [x, , z] = p(s, h); return at(x, 178, z); }), true), "faint") }), D([[500, 0], [590, 0], [500, 50], [590, 50]].map(([s, h]) => p(s, h, 178)), { tone: "hi", size: 0.8 }));
    // brake drum on the shaft between them
    out.push(ring(300, 362, 36, { tone: "mid" }), ring(225, 300, 88, { tone: "mid" }), ring(120, 226, 38, { tone: "mid" }));
    out.push(bed(236, 288, 80, 112, -48, 48, { tone: "hi" }), bed(242, 282, -138, -80, -34, 34, { tone: "mid" }));
    // gearbox
    const c = 40, [x0, x1, z0, z1] = DRIVE.box, oct = [[x0 + c, z0], [x1 - c, z0], [x1, z0 + c], [x1, z1 - c], [x1 - c, z1], [x0 + c, z1], [x0, z1 - c], [x0, z0 + c]];
    out.push(slab(oct, -150, 150, { tone: "hi", inner: L(line(T.inset(oct, 26).map(([x, z]) => at(x, 150, z)), true), "lo") }), D(T.inset(oct, 13).map(([x, z]) => [x, 150, z]), { tone: "hi", size: 1 }));
    out.push(disc(gx, gz, 150, 190, 84, { tone: "hi" }, { steps: 44 }), D(Array.from({ length: 8 }, (_, i) => [gx + 68 * Math.cos((i * TAU) / 8), 190, gz + 68 * Math.sin((i * TAU) / 8)]), { tone: "hi", size: 0.9 }), disc(gx, gz, 190, 480, 34, { tone: "mid" }, { steps: 28 }));
    return out.join("");
  }

  // ---- the handrail's own drive: the plate its rollers are mounted on
  function railDrive() {
    const on = T.gripOn, x0 = T.GRIP.x0 - 74, x1 = T.GRIP.x0 + 3 * T.GRIP.gap + 74, w = -Y.rail, roll = ([x, z]) => disc(x, z, w - 38, w + 38, T.GRIP.r, { tone: "hi" }, { steps: 30 });
    return { plate: slab([on(x0, -128), on(x1, -128), on(x1, 134), on(x0, 134)], -512, -506, { tone: "mid" }) + D([on(x0 + 18, -108), on(x1 - 18, -108), on(x0 + 18, 114), on(x1 - 18, 114)].map(([x, z]) => [x, -506, z]), { tone: "hi", size: 0.9 }),
      low: T.ROLLERS.map(([q]) => roll(q)).join(""), high: T.ROLLERS.map(([, q]) => roll(q)).join("") };
  }

  // ---- the near side: cladding in four lengths and one end. Each slides out towards you.
  const CUTS = [XL, 880, 2400, 3920, XR];
  function cladding(i) {
    const x0 = CUTS[i], x1 = CUTS[i + 1], top = between(DECK, x0, x1).map(([x, z]) => [x, z - 170]), low = between(PIT, x0, x1).map(([x, z]) => [x, z - BEAM]), poly = [...low, ...[...top].reverse()], y = Y.skin;
    let trim = line(low.map(([x, z]) => at(x, y, z + 70))) + line(top.map(([x, z]) => at(x, y, z - 40))), vents = "";
    if (i === 2) for (let j = 0; j < 9; j++) { const x = x0 + 560 + j * 46, z = (pitAt(x) + deckAt(x)) / 2 - 60; vents += line([[x, z - 130], [x + 16, z - 130 + 16 * SLOPE], [x + 16, z + 130 + 16 * SLOPE], [x, z + 130]].map(([u, w]) => at(u, y, w)), true); }
    const screws = [[x0 + 40, 0], [x1 - 40, 0]].flatMap(([x]) => [[x, y, pitAt(x) + 50], [x, y, deckAt(x) - 240]]);
    return slab(poly, Y.out, y, { tone: "mid", inner: L(trim, "faint") + (vents ? L(vents, "lo") : "") }) + D(screws, { size: 1 });
  }
  const endPanel = () => slab([[XL - 16, pitAt(XL) - BEAM], [XL, pitAt(XL) - BEAM], [XL, DECK[0][1] - 20], [XL - 16, DECK[0][1] - 20]], -Y.skin, Y.skin, { tone: "mid" });

  // ---- wooden riders, standing at the origin
  const GUESTS = [{ h: 1.0 }, { h: 0.94, skirt: true }, { h: 1.04, hat: true }, { h: 0.7 }, { h: 0.97, bag: true }, { h: 1.02, skirt: true, hat: true }, { h: 0.92 }, { h: 0.99, bag: true }];
  function rider(n) {
    const g = GUESTS[n % GUESTS.length], q = g.h, F = (x, y, z = 0) => G.frameOf(world([x * q, y * q, z * q]), [0, 0, 1], [1, 0, 0], [0, 1, 0]), turn = (pts, x = 0, y = 0, opt = {}) => S(G.solidOf(pts.map(([s, r, c]) => [s * q * U, r * q * U, c]), F(x, y), P, opt), { tone: "hi", crease: "lo" }), out = [];
    const arm = (s) => turn([[770, 20], [778, 36, 1], [830, 42, 1], [1090, 40, 1], [1260, 50, 1], [1330, 46, 1], [1352, 18]], 0, s * 206);
    out.push(arm(-1));
    if (g.skirt) out.push(turn([[0, 46], [40, 60], [430, 56]], 0, -66), turn([[0, 46], [40, 60], [430, 56]], 0, 66), turn([[400, 168], [412, 172], [700, 150, 1], [930, 118]]));
    else out.push(turn([[0, 60], [46, 74], [60, 60], [440, 66, 1], [800, 80]], 0, -80), turn([[0, 60], [46, 74], [60, 60], [440, 66, 1], [800, 80]], 0, 80), turn([[770, 128], [790, 148, 1], [860, 150, 1], [930, 128]]));
    out.push(turn([[918, 112], [940, 120, 1], [1100, 146, 1], [1260, 156, 1], [1340, 128, 1], [1384, 60]]), turn([[1376, 46], [1440, 44]]));
    out.push(S(G.sphereOf(world([0, 0, 1545 * q]), 118 * q * U, P, { steps: 44 }), { tone: "hi" }));
    if (g.hat) out.push(`<g class="es-dark">${turn([[1580, 178], [1596, 178]]) + turn([[1596, 122], [1700, 114], [1716, 100]])}</g>`);
    out.push(arm(1));
    if (g.bag) { const b = (pts) => pts.map(([x, z]) => [x * q, z * q]); out.push(slab(b([[-170, 400], [170, 400], [170, 660], [-170, 660]]), 172 * q, 252 * q, { tone: "hi", ramp: T.DARK, crease: "mid" }), slab(b([[-46, 660], [-34, 660], [-34, 700], [34, 700], [34, 660], [46, 660], [46, 714], [-46, 714]]), 204 * q, 220 * q, { tone: "hi", ramp: T.DARK, crease: "mid" })); }
    return out.join("");
  }
  return { postPoly, floorPolys, driveShapes, GROUND, BASE, base, under, pads, shell, nearBeam, nearPosts, nearArms, POSTS, balustrade, floor, shaft, cap, drive, DRIVE, railDrive, cladding, endPanel, CUTS, rider, GUESTS, LEGS };
}
