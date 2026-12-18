// The parts that never swing: plate, ground timbers, trough, A-frames, shores, winch, tools and spare stones.
// Each part is { name, svg, poly, y0, y1 }: its drawing, and the [x, z] outline over a span of y that places it in depth.
export function makeFrame(k, G, P, T) {
  const { S, L, D, at, seg, hexa, timber, box3, slabY, acrossY, ordered, rect, AX, WINCH, winchF, RULE } = T;
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], mul = G.mul3;
  const PLATE = { x: -118, y: -67, w: 196, d: 152, r: 8 };
  const depth = (x, y, z = 0) => k.depthOf([x, y, z], P);

  function plate() {
    const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -17, 12, P)}"/>`];
    for (const [x, y] of k.corners(PLATE, 20).sort((a, b) => depth(...a) - depth(...b))) {
      out.push(S(k.cylinder(x, y, 7, -17, 1.6, P, 28), { tone: "lo" }), S(k.cylinder(x, y, 5.4, -15.4, 5.4, P, 28), { tone: "mid" }));
    }
    out.push(S(k.slabOf(PLATE, -10, 10, P, 8, 1.4), { tone: "mid", inner: L(k.sideSeam(PLATE, -7, P, 8), { tone: "faint" }) }));
    out.push(L(k.planOutline(k.insetPlan(PLATE, 2.4), 0, P), { tone: "lo" }));
    const screws = k.corners(PLATE, 8);
    out.push(L(screws.map(([x, y]) => k.ring(x, y, 2.2, 0, P, 16)).join(""), { tone: "lo" }), D(screws.map(([x, y]) => [x, y, 0]), { size: 0.6 }));
    // range rule: 0 to 300 m, a tick every 10 m
    const strip = { x: RULE.x0 - 4, y: RULE.y, w: 300 * RULE.k + 8, d: 6, r: 1 };
    out.push(S(k.slabOf(strip, 0, 0.8, P, 3), { tone: "mid", crease: "none" }));
    const t = k.topTicks(RULE.x0, RULE.x0 + 300 * RULE.k + 0.01, 10 * RULE.k, 5, strip.y, 0.8, [2, 4], P);
    out.push(L(t.minor, { tone: "lo" }), L(t.major, { tone: "mid" }));
    for (const m of [0, 100, 200, 300]) out.push(k.faceTextSvg(k.topMatrix([RULE.x0 + m * RULE.k, RULE.y + 12.2], 0, P, "x"), m === 300 ? "300 m" : String(m), { size: 5, tone: "mid", anchor: "middle" }));
    return out.join("");
  }

  const ground = () => [[-68.5, -32, 32], [-46, -62, 62], [0, -32, 32], [58.5, -62, 62]].map(([x, y0, y1], i) => ({ name: `cross${i}`, poly: rect(x - 4.2, x + 4.2, 0, 6), y0, y1, svg: timber([x, y0, 3], [x, y1, 3], mul(X, 4.2), mul(Z, 3)) }));

  function trough() {
    const { x0, x1 } = T.TROUGH, planks = [];
    for (let x = x0 + 14; x < x1 - 4; x += 14) planks.push(seg([x, -5.4, 8.8], [x, 5.4, 8.8]));
    const ring = (z) => [[x0, -5.4, z], [x1, -5.4, z], [x1, 5.4, z], [x0, 5.4, z]];
    return [
      { name: "farRail", poly: rect(x0, x1, 6, 12), y0: -7.6, y1: -5.4, svg: box3(x0, x1, -7.6, -5.4, 6, 12, { tone: "mid" }) },
      { name: "floor", poly: rect(x0, x1, 6, 8.8), y0: -5.4, y1: 5.4, svg: S(hexa(ring(6), ring(8.8)), { tone: "mid", inner: L(planks.join("") + seg([x0, 0, 8.8], [x1, 0, 8.8]), { tone: "faint" }) }) },
    ];
  }

  // one side of the frame (j = -1 far, 1 near), in painting order
  function side(j) {
    const ya = j > 0 ? 21 : -27, yb = ya + 6, ym = (ya + yb) / 2, face = yb, t = mul(Y, 3);
    const items = [], id = j > 0 ? "near." : "far.";
    const bar = (name, a, b, w, opt = {}) => {                   // timber in the x-z plane with half-width w
      const d = G.unit3([b[0] - a[0], 0, b[1] - a[1]]), n = [-d[2], 0, d[0]];
      const poly = [[a[0] - n[0] * w, a[1] - n[2] * w], [b[0] - n[0] * w, b[1] - n[2] * w], [b[0] + n[0] * w, b[1] + n[2] * w], [a[0] + n[0] * w, a[1] + n[2] * w]];
      items.push({ name: id + name, poly: opt.poly ?? poly, y0: ya, y1: yb, svg: timber([a[0], ym, a[1]], [b[0], ym, b[1]], opt.t ?? t, mul(n, w), opt) + (opt.after ?? "") });
    };
    bar("sill", [-96, 9.5], [64, 9.5], 3.5, { after: D([-68.5, 0].flatMap((x) => [[x - 1.8, face, 9.5], [x + 1.8, face, 9.5]]), { size: 0.7, tone: "hi" }) });
    const legX = (z) => 46 - (40 * (z - 13)) / 91;
    for (const s of [-1, 1]) {
      const cut0 = [Z, [0, 0, 13]], cut1 = [Z, [0, 0, 104]], q = s < 0 ? "Rear" : "Front";
      const lx = (z, o = 0) => s * legX(z) + o;
      let pegs = "";
      if (j > 0 && s < 0) for (let z = 63; z < 100; z += 9) pegs += S(G.disc(face, face + 4.4, 0.9, acrossY(lx(z), z), P, { steps: 12 }), { tone: "mid" });
      const bolts = D((s < 0 && j > 0 ? [] : [35, 56, 60, 99]).map((z) => [lx(z), face, z]), { size: 0.7, tone: "hi" });
      bar("leg" + q, [s * 46, 13], [s * 6, 104], 4.2, { cut0, cut1, after: bolts + pegs, poly: [[lx(13) - 4.6, 13], [lx(13) + 4.6, 13], [lx(104) + 4.6, 104], [lx(104) - 4.6, 104]] });
      // foot iron: a gusset bolted over the leg and the sill
      const g = [[lx(13) - 6.4, 7.5], [lx(13) + 6.4, 7.5], [lx(22) + 4, 22], [lx(22) - 4, 22]];
      items.push({ name: id + "gusset" + q, poly: g, y0: face, y1: face + 0.8, svg: S(slabY(g, face, face + 0.8), { tone: "mid" }) + D([[lx(13) - 3.4, face + 0.8, 10], [lx(13) + 3.4, face + 0.8, 10], [lx(19), face + 0.8, 18.6], [lx(14), face + 0.8, 14]], { size: 0.7, tone: "hi" }) });
      const n = G.unit3([91, 0, s * 40]);
      if (j < 0) bar("knee" + q, [s * 17, 13], [lx(44), 44], 2.6, { cut0, cut1: [n, [lx(44, -s * 4.2), 0, 44]], t: mul(Y, 2.4), seam: 0.5, poly: [[s * 13, 13], [s * 21, 13], [lx(44, -s * 4.6), 41], [lx(44, -s * 6), 47]] });
    }
    const n = (s) => G.unit3([91, 0, s * 40]);
    bar("tie", [-legX(58), 58], [legX(58), 58], 3.4, { cut0: [n(-1), [-legX(58) + 4.6, 0, 58]], cut1: [n(1), [legX(58) - 4.6, 0, 58]], t: mul(Y, 2.6), poly: rect(-legX(58) + 6, legX(58) - 6, 54.6, 61.4) });
    // pillow block carrying the axle, strapped down with iron
    const b0 = ya - 1, b1 = yb + 1, block = [[-11, 104], [11, 104], [11, 117], [6, 125], [-6, 125], [-11, 117]];
    const iron = (p, q, pp, qq) => { const r = ([x, z]) => [[x, ym - 1.6, z], [x, ym + 1.6, z]]; const [a, b] = r(p), [c, d] = r(q), [e, f] = r(pp), [g, h] = r(qq); return S(hexa([a, b, d, c], [e, f, h, g]), { tone: "mid" }); };
    let top = S(slabY(block, b0, b1), { tone: "mid" });
    top += iron([11, 104], [11, 117], [11.8, 104], [11.8, 117.4]) + iron([11, 117], [6, 125], [11.8, 117.4], [6.4, 125.9]) + iron([6, 125], [-6, 125], [6.4, 125.9], [-6.4, 125.9]);
    top += D([[11.8, ym, 107], [11.8, ym, 113]], { size: 0.7, tone: "hi" });
    top += L(seg([-11, b1, 110.4], [11, b1, 110.4]), { tone: "lo" }) + D([[-8.6, b1, 107], [8.6, b1, 107], [-8.6, b1, 114], [8.6, b1, 114]], { size: 0.7, tone: "hi" });
    const F = acrossY(0, AX), bore = k.pathOf(Array.from({ length: 32 }, (_, i) => at(G.pointOf(F, b1, 4, (i / 32) * Math.PI * 2))), true);
    top += `<path class="tr-well" d="${bore}"/>` + L(bore, { tone: "mid" });       // the empty bearing, until the axle goes in
    items.push({ name: id + "block", poly: [[-12, 104], [12, 104], [12, 118], [7, 126], [-7, 126], [-12, 118]], y0: b0, y1: b1, svg: top });
    const out = ordered(items);
    const washer = { name: id + "washer", poly: rect(-6.4, 6.4, AX - 6.4, AX + 6.4), y0: b1, y1: b1 + 1, svg: S(G.disc(b1, b1 + 1, 6.4, F, P, { steps: 32 }), { tone: "mid" }) };
    const stub = { name: id + "axleEnd", poly: rect(-4, 4, AX - 4, AX + 4), y0: b1 + 1, y1: b1 + (j > 0 ? 7 : 1.1), svg: S(G.disc(b1 + 1, b1 + (j > 0 ? 7 : 1.1), 4, F, P, { steps: 28 }), { tone: "hi" }) + (j > 0 ? L(G.circleOf(F, b1 + 7, 2.5, P, 24), { tone: "lo" }) : "") };
    out.push(washer, stub);
    if (j > 0) {
      const pin = (z) => [[-0.9, b1 + 3, z], [0.9, b1 + 3, z], [0.9, b1 + 4.6, z], [-0.9, b1 + 4.6, z]];
      out.push({ name: id + "linchpin", poly: rect(-0.9, 0.9, AX + 3.7, AX + 7.6), y0: b1 + 3, y1: b1 + 4.6, svg: S(hexa(pin(AX + 3.7), pin(AX + 7.6)), { tone: "hi" }) });
    }
    // raking shores from the outriggers to the legs
    const shores = [];
    for (const s of [-1, 1]) {
      const lz = 50, yf = j > 0 ? yb : ya, fx = s > 0 ? 58.5 : -46, q = s < 0 ? "Rear" : "Front";
      const a = [fx, j * 55, 6], b = [s * legX(lz), yf, lz], d = G.unit3(G.sub3(b, a));
      const w = G.unit3(G.cross3(Z, d)), h = G.cross3(d, w);
      const shore = { name: id + "shore" + q, poly: [[fx - 4, 6], [fx + 4, 6], [b[0] + 4, lz + 4], [b[0] - 4, lz + 4]], y0: j > 0 ? yf + 0.8 : -59, y1: j > 0 ? 59 : yf, svg: timber(a, b, mul(w, 2.7), mul(h, 2.7), { cut0: [Z, [0, 0, 6]], cut1: [Y, [0, yf, 0]] }) };
      shore.slices = Array.from({ length: 8 }, (_, i) => {          // the sloping timber as short blocks, for the depth check
        const p = G.lerp3(a, b, i / 8), q2 = G.lerp3(a, b, (i + 1) / 8), m = [(p[0] + q2[0]) / 2, (p[2] + q2[2]) / 2], hx = Math.abs(p[0] - q2[0]) / 2 + 2.9, hz = Math.abs(p[2] - q2[2]) / 2 + 1.6;
        return { poly: rect(m[0] - hx, m[0] + hx, Math.max(6, m[1] - hz), m[1] + hz), y0: Math.max(shore.y0, Math.min(p[1], q2[1]) - 2.4), y1: Math.min(shore.y1, Math.max(p[1], q2[1]) + 2.4) };
      });
      const c0 = Math.min(j * 59.4, j * 62), c1 = Math.max(j * 59.4, j * 62);
      const chock = { name: id + "chock" + q, poly: rect(fx - 3.6, fx + 3.6, 6, 9.4), y0: c0, y1: c1, svg: box3(fx - 3.6, fx + 3.6, c0, c1, 6, 9.4, { tone: "mid" }) };
      shores.push(...(j > 0 ? [shore, chock] : [chock, shore]));
    }
    return j > 0 ? [...out, ...shores] : [...shores, ...out];
  }

  function winch() {
    const { x, z, y0, y1, r } = WINCH;
    const skid = (y, n) => ({ name: "winch.skid" + n, poly: rect(x - 17, x + 17, 0, 4.8), y0: y - 2.6, y1: y + 2.6, svg: timber([x - 17, y, 2.4], [x + 17, y, 2.4], mul(Y, 2.6), mul(Z, 2.4)) });
    const cp = [[x - 10, 4.8], [x + 10, 4.8], [x + 5, z + 6], [x - 5, z + 6]];
    const cheek = (y, n) => ({ name: "winch.cheek" + n, poly: cp, y0: y - 1.5, y1: y + 1.5, svg: S(slabY(cp, y - 1.5, y + 1.5), { tone: "mid" }) + L(G.circleOf(winchF, y + 1.5, 3.4, P, 24), { tone: "lo" }) + D([[x - 7, y + 1.5, 7.4], [x + 7, y + 1.5, 7.4]], { size: 0.7, tone: "hi" }) });
    const round = (q) => rect(x - q, x + q, z - q, z + q);
    const drum = { name: "winch.drum", poly: round(r), y0, y1, svg: S(G.disc(y0, y1, r, winchF, P, { steps: 32 }), { tone: "hi", inner: L(Array.from({ length: 8 }, (_, i) => G.arcOf(winchF, y0 + 2 + i * 1.25, r, P)).join(""), { tone: "lo" }) }) };
    return [skid(y0 - 1.5, 0), cheek(y0 - 1.5, 0), drum, skid(y1 + 1.5, 1), cheek(y1 + 1.5, 1), { name: "winch.shaft", poly: round(2.2), y0: y1 + 3, y1: 57.4, svg: S(G.disc(y1 + 3, 57.4, 2.2, winchF, P, { steps: 18 }), { tone: "mid" }) }];
  }

  function stones() {
    const cx = 27, cy = 46, r = T.RB, out = [];
    const plan = { x: cx - 10, y: cy - 10, w: 20, d: 20, r: 1.5 };
    out.push(S(k.slabOf(plan, 0, 1.6, P, 4, 0.4), { tone: "mid" }), L(k.planOutline(k.insetPlan(plan, 1.6), 1.6, P, 4), { tone: "faint" }));
    const balls = [];
    for (const a of [-1, 1]) for (const b of [-1, 1]) balls.push([cx + a * (r + 0.1), cy + b * (r + 0.1), 1.6 + r]);
    balls.push([cx, cy, 1.6 + r + r * Math.SQRT2]);
    balls.sort((p, q) => G.dot3(p, T.V) - G.dot3(q, T.V));
    for (const b of balls) out.push(S(G.sphereOf(b, r, P, { steps: 36 }), { tone: "mid" }));
    return [{ name: "spares", poly: [[cx - 10, 0], [cx + 10, 0], [cx + 10, 1.6], [cx + 4, 14.6], [cx - 4, 14.6], [cx - 10, 1.6]], y0: cy - 10, y1: cy + 10, svg: out.join("") }];
  }

  // a coil of spare rope, a maul and two levers for the winch, lying by the near sill
  function tools() {
    const coil = [], bits = [];
    for (const [r, z] of [[8.4, 0], [8, 1.9], [8.3, 3.8]]) {
      const ringF = G.frameOf([6, 47, z], Z, X, Y), hole = k.pathOf(Array.from({ length: 40 }, (_, i) => at(G.pointOf(ringF, 1.9, r - 3, (i / 40) * Math.PI * 2))), true);
      coil.push(S(G.disc(0, 1.9, r, ringF, P, { steps: 40 }), { tone: "mid" }));
      if (z > 3) coil.push(L(G.circleOf(ringF, 1.9, r - 1.5, P, 40), { tone: "lo" }), `<path class="tr-well" d="${hole}"/>`, L(hole, { tone: "mid" }));
    }
    for (const a of [0.5, 1.3]) { const F = G.frameOf([6, 47, 0], Z, X, Y); coil.push(L(k.pathOf([at(G.pointOf(F, 5.7, 5.3, a)), at(G.pointOf(F, 5.7, 8.3, a))]), { tone: "mid" })); }
    for (const y of [40, 44.6]) { const F = G.frameAlong([-38, y, 1.2], [1, 0.04, 0]); bits.push(S(G.disc(0, 30, 1.2, F, P, { steps: 14 }), { tone: "mid" }), L(G.arcOf(F, 25, 1.2, P), { tone: "faint" })); }
    const H = G.frameAlong([-33, 52, 1.1], [1, 0.12, 0]), hd = G.frameAlong([-9, 48.4, 3.2], [-0.12, 1, 0]);
    bits.push(S(G.disc(0, 24, 1, H, P, { steps: 14 }), { tone: "mid" }), S(G.disc(0, 12, 3.2, hd, P, { steps: 28 }), { tone: "hi", inner: L(G.arcOf(hd, 1.8, 3.2, P) + G.arcOf(hd, 10.2, 3.2, P), { tone: "lo" }) }), L(G.circleOf(hd, 12, 2.2, P, 24), { tone: "faint" }));
    return [{ name: "maul", poly: rect(-38, -5, 0, 6.4), y0: 38.8, y1: 60.4, svg: bits.join("") }, { name: "coil", poly: rect(-2.4, 14.4, 0, 5.7), y0: 38.6, y1: 55.4, svg: coil.join("") }];
  }

  return { PLATE, plate, ground, trough, side, winch, stones, tools };
}
