// Drawing helpers and every moving part. World units: 0.55 per millimetre in Fig 1; x right, y toward the
// front of the player, z up from the top of the plinth. The build and the page share this file.
export function makeKit(k, G, P) {
  const V = G.viewOf(P), at = (p) => k.iso(p, P);
  const S = (paths, style) => k.solidSvg(paths, style), L = (d, style) => k.lineSvg(d, style), D = (pts, style) => k.dotsSvg(pts.map(at), style);
  const { add3, sub3, mul3, dot3, unit3, cross3 } = G;
  const seg = (...pts) => k.pathOf(pts.map(at)), face = (...pts) => k.pathOf(pts.map(at), true);
  function hexa(a, b) {                                           // convex solid between two matching loops of corners
    const n = a.length, all = [...a, ...b], mid = mul3(all.reduce(add3), 1 / all.length);
    const faces = [a.map((_, i) => i), b.map((_, i) => n + i)];
    for (let i = 0; i < n; i++) faces.push([i, (i + 1) % n, n + ((i + 1) % n), n + i]);
    const flat = all.map(at), buckets = [[], [], [], [], []], seen = [];
    for (const f of faces) {
      let nor = unit3(cross3(sub3(all[f[1]], all[f[0]]), sub3(all[f[2]], all[f[0]])));
      if (dot3(nor, sub3(mul3(f.map((i) => all[i]).reduce(add3), 1 / f.length), mid)) < 0) nor = mul3(nor, -1);
      const vis = dot3(nor, V) > 1e-6;
      seen.push(vis);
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
    return { fill: hull, outline: hull, crease: crease.join(""), top: buckets[4].join(""), shades: buckets.slice(0, 4).map((l) => l.join("")) };
  }
  // a block in a frame: centre line from o along a, half-width along b, half-height along c
  const block = (o, a, b, c, s0, s1, w0, w1, h0, h1) => {
    const p = (s, w, h) => add3(o, add3(mul3(a, s), add3(mul3(b, w), mul3(c, h)))), loop = (s) => [p(s, w0, h0), p(s, w1, h0), p(s, w1, h1), p(s, w0, h1)];
    return hexa(loop(s0), loop(s1));
  };
  const box3 = (x0, x1, y0, y1, z0, z1) => hexa([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]);
  const O = at([0, 0, 0]), shift = (v) => { const q = at(v); return [q[0] - O[0], q[1] - O[1]]; };
  // a flat plane at height z as an SVG matrix: anything drawn in world units inside it lies on that plane, so it can simply be rotated
  const plane = (c) => { const o = at(c), x = shift([1, 0, 0]), y = shift([0, 1, 0]); return `matrix(${[...x, ...y, ...o].map((v) => v.toFixed(5)).join(" ")})`; };
  return { P, V, at, S, L, D, seg, face, hexa, block, box3, shift, plane };
}

// ============================================================ Fig 1: the turntable
export function makeDeck(k, G, P, MODEL) {
  const K = makeKit(k, G, P), { V, at, S, L, D, seg, hexa, block, plane } = K, { R } = MODEL, U = R.U;
  const { add3, mul3, dot3 } = G;
  const C = [-38, 4], PIVOT = [58, -71];                           // spindle and arm pivot, 122.1 units (222 mm) apart
  const Z = { platter0: 4, platter1: 20, mat: 21, record: 22.6, arm: 35 };
  const MOTOR = [-111, 79], TO_SPINDLE = Math.atan2(C[1] - PIVOT[1], C[0] - PIVOT[0]);
  const ringAt = (r, g, z) => [C[0] + r * Math.cos(g), C[1] + r * Math.sin(g), z];

  // ---- the belt: an open loop round the platter and the pulley
  const RP = R.platter * U;
  function belt(rpm, travel) {
    const rp = MODEL.pulleyRadius(rpm) * U, u = (rpm - MODEL.LP) / (45 - MODEL.LP), z = 10.6 - 4.4 * Math.max(0, Math.min(1, u));
    const dx = MOTOR[0] - C[0], dy = MOTOR[1] - C[1], d = Math.hypot(dx, dy), g = Math.atan2(dy, dx), open = Math.acos((RP - rp) / d);
    const on = (r, ang, c, h) => [c[0] + r * Math.cos(ang), c[1] + r * Math.sin(ang), h];
    const ribbon = (pts) => { const lo = pts.map((p) => at([p[0], p[1], z])), hi = pts.map((p) => at([p[0], p[1], z + 2.6])); return `<path class="rp-belt" d="${k.pathOf([...lo, ...hi.reverse()], true)}"/>`; };
    const a1 = g - open, a2 = g + open;                            // where the belt leaves the platter on each side
    const strand = (ang) => ribbon([on(RP + 0.2, ang, C, z), on(rp + 0.2, ang, MOTOR, z)]);
    const view = Math.atan2(V[1], V[0]), arc = (c, r, from, to) => { const pts = []; for (let i = 0; i <= 60; i++) { const ang = from + ((to - from) * i) / 60; if (Math.cos(ang - view) > 0) pts.push(on(r, ang, c, z)); else if (pts.length) break; } return pts.length > 1 ? ribbon(pts) : ""; };
    // a joint in the belt, so you can see it travel
    const wrap = RP * (2 * Math.PI - 2 * open), straight = Math.sqrt(d * d - (RP - rp) ** 2), small = rp * 2 * open, total = wrap + 2 * straight + small;
    let s = ((travel % total) + total) % total, p, n;
    if (s < wrap) { const ang = a2 + s / RP; p = on(RP + 0.3, ang, C, z); n = ang; }
    else if ((s -= wrap) < straight) { p = G.lerp3(on(RP + 0.3, a1, C, z), on(rp + 0.3, a1, MOTOR, z), s / straight); n = a1; }
    else if ((s -= straight) < small) { const ang = a1 + s / rp; p = on(rp + 0.3, ang, MOTOR, z); n = ang; }
    else { s -= small; p = G.lerp3(on(rp + 0.3, a2, MOTOR, z), on(RP + 0.3, a2, C, z), s / straight); n = a2; }
    const t = [-Math.sin(n), Math.cos(n)], mark = Math.cos(n - view) > 0.05 ? `<path class="rp-joint" d="${K.face([p[0] - t[0] * 1.6, p[1] - t[1] * 1.6, z], [p[0] + t[0] * 1.6, p[1] + t[1] * 1.6, z], [p[0] + t[0] * 1.6, p[1] + t[1] * 1.6, z + 2.6], [p[0] - t[0] * 1.6, p[1] - t[1] * 1.6, z + 2.6])}"/>` : "";
    const hidden = []; for (let i = 0; i <= 60; i++) { const ang = a2 - 2 * Math.PI + ((a1 - a2 + 2 * Math.PI) * i) / 60; if (Math.cos(ang - view) <= 0.04) hidden.push(on(RP + 0.2, ang, C, z)); }
    return { loop: { pts: ribbon(hidden), strand: strand(a2) }, back: strand(a2), front: arc(C, RP + 0.2, a2 - 2 * Math.PI, a1) + strand(a1) + arc(MOTOR, rp + 0.2, a1, a2) + mark, rp };
  }
  function pulley(angle) {                                        // two steps, one for each speed, under a cap
    const step = (r, z, h) => S(k.cylinder(MOTOR[0], MOTOR[1], r, z, h, P, 36), { tone: "hi" }), [x, y] = MOTOR;
    const r45 = MODEL.pulleyRadius(45) * U, r33 = MODEL.pulleyRadius(MODEL.LP) * U;
    return { steps: step(r45 + 1, 5, 0.8) + step(r45, 5.8, 3.8) + step(r33, 9.6, 4.4), cap: step(r33 + 1.2, 14, 1) + L(k.lineOnTop([x - Math.cos(angle) * 4.4, y - Math.sin(angle) * 4.4], [x + Math.cos(angle) * 4.4, y + Math.sin(angle) * 4.4], 15, P), { tone: "hi", free: true }) + S(k.cylinder(x, y, 1.1, 15, 1.2, P, 14), { tone: "mid" }) };
  }

  // ---- the arm, at angle beta from the line to the spindle, lifted by `up` (0 down, 1 raised)
  const REACH = R.reach * U, OFF = (R.offset * Math.PI) / 180;
  function armFrame(beta, up) {
    const g = TO_SPINDLE - beta, pitch = (up * 7.5) / REACH, a = [Math.cos(g) * Math.cos(pitch), Math.sin(g) * Math.cos(pitch), Math.sin(pitch)];
    const b = [-Math.sin(g), Math.cos(g), 0], c = G.cross3(a, b), o = [PIVOT[0], PIVOT[1], Z.arm];
    return { g, a, b, c, o, pt: (s, w = 0, h = 0) => add3(o, add3(mul3(a, s), add3(mul3(b, w), mul3(c, h)))) };
  }
  function arm(beta, up) {
    const F = armFrame(beta, up), parts = [], put = (p, svg, bias = 0, name = "") => parts.push({ d: dot3(p, V) + bias, svg, name });
    const tip = F.pt(REACH, 0, Z.record - Z.arm);                   // the needle, exactly on the arc through the groove
    const rot = (v, q) => add3(mul3(v, Math.cos(q)), mul3(G.cross3(F.c, v), Math.sin(q)));
    const ha = rot(F.a, OFF), hb = rot(F.b, OFF), axis = { ...F };
    const heel = add3(F.pt(REACH), mul3(ha, -21));                  // where the headshell meets the tube
    const tubeDir = G.sub3(heel, F.o), len = G.len3(tubeDir), tube = G.frameAlong(F.o, tubeDir);
    // counterweight and its stub behind the pivot
    const back = G.frameAlong(F.o, mul3(F.a, -1));
    put(F.pt(-33), S(G.disc(31, 34, 1.5, back, P, { steps: 18 }), { tone: "mid" }), 0, "tail");
    put(F.pt(-9), S(G.disc(4, 14, 1.5, back, P, { steps: 18 }), { tone: "mid" }), 0, "stub");
    put(F.pt(-23), S(G.disc(14, 18, 7.6, back, P, { steps: 40 }), { tone: "mid" }) + S(G.disc(18, 31, 8.8, back, P, { steps: 44, bevel: 0.6 }), { tone: "hi", inner: L([20.5, 28.5].map((s) => G.arcOf(back, s, 8.8, P)).join(""), { tone: "lo" }) + L(G.ribsOf(back, 20.5, 28.5, 8.8, 44, P), { tone: "faint" }) }), 0, "weight");
    // the tube, tapering to the headshell collar
    put(add3(F.o, mul3(tube.a, len * 0.5)), S(G.solidOf([[6, 0], [6, 2.7], [len - 8, 1.9], [len - 8, 0]], tube, P), { tone: "hi" }), 0, "tube");
    put(add3(F.o, mul3(tube.a, len - 4)), S(G.disc(len - 8, len - 1, 2.6, tube, P, { steps: 22 }), { tone: "mid", inner: L(G.arcOf(tube, len - 6, 2.6, P) + G.arcOf(tube, len - 3, 2.6, P), { tone: "lo" }) }), 0, "collar");
    // headshell, cartridge, needle: the needle is drawn before the body that overhangs it
    const q = (s, w, h) => add3(heel, add3(mul3(ha, s), add3(mul3(hb, w), mul3(F.c, h))));
    const nd = k.pathOf([at(q(16.8, 0, -7.2)), at(add3(tip, mul3(F.c, 2.2))), at(tip)]), stylus = `<path class="rp-needle-out" d="${nd}"/><path class="rp-needle" d="${nd}"/>`;
    const body = S(block(heel, ha, hb, F.c, 2, 14.5, -4.4, 4.4, -9, -1.2), { tone: "hi", inner: L(seg(q(2, -4.4, -4.6), q(14.5, -4.4, -4.6), q(14.5, 4.4, -4.6)), { tone: "lo" }) }) + S(block(heel, ha, hb, F.c, 14.5, 17, -2.6, 2.6, -8.6, -4.8), { tone: "mid" });
    const shell = S(block(heel, ha, hb, F.c, -1, 18, -5.4, 5.4, -1.2, 0.4), { tone: "hi", inner: "" }) + L([-2, 2].map((w) => seg(q(5, w, 0.4), q(15, w, 0.4))).join(""), { tone: "faint", free: true }) + D([q(8, -2.6, 0.4), q(8, 2.6, 0.4), q(13, -2.6, 0.4), q(13, 2.6, 0.4)], { size: 0.8, tone: "hi" });
    const ld = k.pathOf([q(12, -5.2, -0.4), q(13, -8.4, -0.2), q(14, -11, 1.8)].map(at)), lift = `<path class="rp-needle-out" d="${ld}"/><path class="rp-needle" d="${ld}"/>`;
    put(q(10, 0, -4), body + shell + lift + stylus, 6, "shell");
    // the bearing yoke: a collar on the tube between two uprights
    const yoke = (j) => S(block([PIVOT[0], PIVOT[1], 0], [0, 0, 1], F.a, F.b, 27, 40, -2.6, 2.6, j * 8 - 1.1, j * 8 + 1.1), { tone: "mid" });
    const hb2 = G.frameOf(F.o, F.b, F.a, mul3(F.c, -1)), screw = (j) => S(G.disc(Math.min(j * 9.1, j * 10.4), Math.max(j * 9.1, j * 10.4), 1.7, hb2, P, { steps: 18 }), { tone: "hi" });
    for (const j of [-1, 1]) put(add3([PIVOT[0], PIVOT[1], 34], mul3(F.b, j * 8)), j * dot3(F.b, V) > 0 ? yoke(j) + screw(j) : screw(j) + yoke(j), 0, "yoke" + j);
    put(F.o, S(G.disc(-7, 7, 4.2, G.frameAlong(F.o, F.a), P, { steps: 30 }), { tone: "hi", inner: L(G.arcOf(G.frameAlong(F.o, F.a), 0, 4.2, P), { tone: "lo" }) }), 0, "bearing");
    parts.sort((x, y) => x.d - y.d);
    const base = S(k.cylinder(PIVOT[0], PIVOT[1], 11.6, 24.4, 2.6, P, 44, 0.5), { tone: "mid" });
    // a soft shadow on whatever lies beneath
    const flat = (p, z) => [p[0] + (p[2] - z) * 0.32, p[1] - (p[2] - z) * 0.16, z], sh = (z) => k.pathOf(G.hullOf([F.pt(34, -2.4), F.pt(34, 2.4), q(0, -2.4, 0), q(0, 2.4, 0)].map((p) => at(flat(p, z)))), true) + k.pathOf(G.hullOf([q(-1, -5.4, 0), q(-1, 5.4, 0), q(18, -5.4, 0), q(18, 5.4, 0)].map((p) => at(flat(p, z)))), true);
    return { svg: base + parts.map((p) => p.svg).join(""), base, parts, heel, ha, hb, tubeDir, shadow: sh(Z.record), deckShadow: sh(0), tip };
  }
  // the arm at angle beta as separate parts, each with its outline from above, for the assembly
  function armParts(beta) {
    const a = arm(beta, 0), F = armFrame(beta, 0), get = (...n) => a.parts.filter((p) => n.includes(p.name)).map((p) => p.svg).join("");
    const strip = (s0, s1, w0, w1) => [F.pt(s0, w0), F.pt(s1, w0), F.pt(s1, w1), F.pt(s0, w1)].map((p) => [p[0], p[1]]), arc = (r) => Array.from({ length: 9 }, (_, i) => { const g = TO_SPINDLE - ((8 + (i / 8) * 50) * Math.PI) / 180; return [PIVOT[0] + r * Math.cos(g), PIVOT[1] + r * Math.sin(g)]; });
    const h = (s, w) => add3(a.heel, add3(mul3(a.ha, s), mul3(a.hb, w))), flat = (l) => l.map((p) => [p[0], p[1]]), end = G.len3(a.tubeDir), u = G.unit3(a.tubeDir), n = [-u[1], u[0], 0], tp = (s, w) => add3(F.o, add3(mul3(u, s), mul3(n, w)));
    const backF = G.frameAlong(F.o, mul3(F.a, -1));
    return {
      back: mul3(F.a, -24), cueFoot: G.hullOf([...arc(27.5), ...arc(24.5)]),
      base: { name: "armBase", foot: Array.from({ length: 24 }, (_, i) => [PIVOT[0] + 11.6 * Math.cos(i * Math.PI / 12), PIVOT[1] + 11.6 * Math.sin(i * Math.PI / 12)]), z0: 24.4, svg: a.base },
      yokes: [-1, 1].map((j) => ({ name: "yoke" + j, foot: j > 0 ? strip(-2.6, 2.6, 6.9, 10.4) : strip(-2.6, 2.6, -10.4, -6.9), z0: 27, svg: get("yoke" + j) })),
      tube: { name: "tube", foot: G.hullOf(flat([F.pt(-7, -4.2), F.pt(-7, 4.2), F.pt(7, -4.2), F.pt(7, 4.2), tp(end - 1.5, -2.6), tp(end - 1.5, 2.6)])), z0: 31, svg: get("bearing", "tube", "collar") },
      shell: { name: "shell", foot: G.hullOf(flat([h(1.6, -5.4), h(1.6, 5.4), h(21, -5.4), h(21, 5.4)])), z0: 26, svg: get("shell") },
      weight: { name: "weight", foot: strip(-34, -14, -8.8, 8.8), z0: 26, svg: get("weight") },
      // the stub as far as the weight's front face, which is `o` units short of home
      stub: (o) => S(G.disc(4, Math.min(34, 14 + o), 1.5, backF, P, { steps: 18 }), { tone: "mid" }), tail: get("tail"),
    };
  }
  // the belt's far side, seen from inside the loop, for when it hangs above the platter
  function beltFar() {
    const { pts, strand } = belt(MODEL.LP, 60).loop;
    return strand + pts;
  }
  // the cueing platform that raises the arm, and its lever
  function cue(up) {
    const z = 22 + up * 3.6, arc = (r) => Array.from({ length: 13 }, (_, i) => { const g = TO_SPINDLE - ((8 + (i / 12) * 50) * Math.PI) / 180; return [PIVOT[0] + r * Math.cos(g), PIVOT[1] + r * Math.sin(g)]; });
    const ring = [...arc(27.5), ...arc(24.5).reverse()], mid = arc(26)[6];
    return S(k.cylinder(mid[0], mid[1], 1.6, 0, z, P, 16), { tone: "mid" }) + S(k.extrude(ring, z, 1.8, P, { convex: false }), { tone: "hi" });
  }
  function lever(up) {
    const o = [84, -40, 8], g = 1.15 - up * 0.95, a = [0, Math.cos(g), Math.sin(g)], F = G.frameAlong(o, a);
    return S(K.box3(81, 87, -44, -36, 0, 6), { tone: "mid" }) + S(G.disc(0, 15, 0.9, F, P, { steps: 14 }), { tone: "hi" }) + S(G.sphereOf(add3(o, mul3(a, 16)), 1.9, P, { steps: 24 }), { tone: "hi" });
  }
  const KNOB = [70, 67];
  function knob(turn) {                                           // off, 33, 45
    const g = Math.PI / 2 - turn, [x, y] = KNOB;
    return S(k.cylinder(x, y, 9, 1.4, 6.6, P, 48, 0.5), { tone: "hi" }) + L(k.knurl(x, y, 9, 1.4, 8, 44, P, 0), { tone: "lo" }) + L(k.lineOnTop([x + Math.cos(g) * 2, y + Math.sin(g) * 2], [x + Math.cos(g) * 8.5, y + Math.sin(g) * 8.5], 8, P), { tone: "hi", free: "start" });
  }
  return { ...K, C, PIVOT, Z, MOTOR, KNOB, RP, U, TO_SPINDLE, ringAt, belt, beltFar, armParts, pulley, arm, cue, lever, knob, armFrame };
}

// ============================================================ Fig 2: the needle in the groove, 0.25 units per micrometre
export function makeGroove(k, G, P, MODEL) {
  const K = makeKit(k, G, P), { V, at, S, L, seg, face, block } = K, { add3, mul3, dot3 } = G, u = 0.25, M = MODEL.V;
  const X0 = -62, X1 = 58, XS = 8, HALF = 46, DEEP = 34, PITCH = M.pitch * u, TIP = M.tip * u, MAG = [-74, 0, 70], FULC = [-58, 0, 62];
  const DIAL = { l: [26, 78], r: [26, -78], z: -40 };
  // three turns of the groove; `roll` is how far (micrometres) the record has moved, neighbours carry other music
  function vinyl(roll, wave, left, right) {
    const n = 60, at3 = (x, turn) => {
      const p = (2 * Math.PI * (x / u - XS / u - roll)) / wave;
      const g = turn === 0 ? MODEL.groove(p, left, right) : MODEL.groove(p * (turn < 0 ? 1.37 : 0.81) + turn * 2, 0.62 * left + 0.1, 0.62 * right + 0.1);
      return { lo: turn * PITCH + g.lo * u, hi: turn * PITCH + g.hi * u, mid: turn * PITCH + g.mid * u, deep: -g.deep * u };
    };
    const xs = Array.from({ length: n + 1 }, (_, i) => X0 + ((X1 - X0) * i) / n), turns = [-1, 0, 1], cut = turns.map((t) => xs.map((x) => at3(x, t)));
    const end = cut.map((c) => c[n]);                             // the cut face nearest you, with its three V notches
    const prof = [[X1, -HALF, -DEEP], [X1, -HALF, 0], ...end.flatMap((e) => [[X1, e.lo, 0], [X1, e.mid, e.deep], [X1, e.hi, 0]]), [X1, HALF, 0], [X1, HALF, -DEEP]];
    const line = (c, f) => k.pathOf(c.map((e, i) => at(f(e, xs[i]))));
    let lands = "", low = "", high = "", edges = "", ribs = "";
    const strip = (a, b) => k.pathOf([...a.map(at), ...b.map(at).reverse()], true);
    let prev = xs.map((x) => [x, -HALF, 0]);
    for (const c of cut) {
      const lo = c.map((e, i) => [xs[i], e.lo, 0]), mid = c.map((e, i) => [xs[i], e.mid, e.deep]), hi = c.map((e, i) => [xs[i], e.hi, 0]);
      lands += strip(prev, lo); low += strip(lo, mid); high += strip(mid, hi); prev = hi;
      edges += line(c, (e, x) => [x, e.lo, 0]) + line(c, (e, x) => [x, e.hi, 0]) + line(c, (e, x) => [x, e.mid, e.deep]);
      for (const f of [0.34, 0.68]) ribs += line(c, (e, x) => [x, e.lo + (e.mid - e.lo) * f, e.deep * f]) + line(c, (e, x) => [x, e.hi + (e.mid - e.hi) * f, e.deep * f]);
    }
    lands += strip(prev, xs.map((x) => [x, HALF, 0]));
    const c = cut[1], wall = (key) => strip(c.map((e, i) => [xs[i], e[key], 0]), c.map((e, i) => [xs[i], e.mid, e.deep]));
    return `<path class="gr-side" d="${face([X0, HALF, 0], [X1, HALF, 0], [X1, HALF, -DEEP], [X0, HALF, -DEEP])}"/><path class="gr-land" d="${lands}"/><path class="gr-far" d="${low}"/><path class="gr-near" d="${high}"/>` +
      (right ? `<path class="gr-live" d="${wall("lo")}"/>` : "") + (left ? `<path class="gr-live" d="${wall("hi")}"/>` : "") +
      `<path class="gr-rib" d="${ribs}"/><path class="gr-edge" d="${edges}"/><path class="gr-cut" d="${k.pathOf(prof.map(at), true)}"/><path class="gr-line" d="${k.pathOf(prof.map(at), true)}${seg([X0, -HALF, 0], [X1, -HALF, 0])}${seg([X0, HALF, 0], [X1, HALF, 0])}${seg([X0, HALF, -DEEP], [X1, HALF, -DEEP])}${seg([X0, HALF, -DEEP], [X0, HALF, 0], [X0, -HALF, 0])}"/>`;
  }
  // where the groove holds the round tip: a ball of 15 um resting on both walls
  const seat = (wave, roll, left, right) => { const g = MODEL.groove((2 * Math.PI * -roll) / wave, left, right); return [XS, g.mid * u, -g.deep * u + TIP * Math.SQRT2]; };
  const restAt = [XS, 0, -M.half * u + TIP * Math.SQRT2];
  // needle, cantilever and magnet turn together about the rubber ring
  function lever(c) {
    const top = [c[0] - 3, c[1], c[2] + 24], a = G.unit3(G.sub3(FULC, top)), F = G.frameAlong(top, a), len = G.len3(G.sub3(FULC, top));
    const N = G.frameAlong(c, G.unit3(G.sub3(top, c))), h = G.len3(G.sub3(top, c));
    const needle = S(G.solidOf([[-TIP, 0], [-TIP * 0.8, TIP * 0.6, 1], [-TIP * 0.3, TIP * 0.95, 1], [TIP * 0.5, TIP * 1.02], [h * 0.72, 6.6], [h * 0.72, 7], [h + 1, 7], [h + 1, 0]], N, P), { tone: "hi", lit: true });
    const rod = S(G.solidOf([[-9, 0], [-9, 4.4], [len, 4.4], [len, 0]], F, P), { tone: "hi", inner: L(G.arcOf(F, -4, 4.4, P), { tone: "lo" }) });
    const ends = { magnet: add3(FULC, mul3(a, 40)), a };
    const b = [0, 1, 0], d = G.unit3(G.cross3(a, b));
    const magnet = S(G.disc(len - 1, len + 34, 3, F, P, { steps: 22 }), { tone: "mid" }) + S(block(ends.magnet, a, G.cross3(d, a), d, -7, 7, -6, 6, -6, 6), { tone: "hi", lit: true });
    return { front: needle, rod, magnet, ends };
  }
  function dial(which, value) {                                   // a small meter: the coil's voltage swings its needle either way
    const [x, y] = DIAL[which], z = DIAL.z + 13.2, g = value * 0.95, p = (r, q) => [x - Math.cos(q) * r, y + Math.sin(q) * -r];
    const b = p(15.4, g), t = p(-4, g);
    return L(k.lineOnTop([t[0], t[1]], [b[0], b[1]], z, P), { tone: "lit", className: "gr-hand", free: true }) + S(k.cylinder(x, y, 1.8, z - 0.2, 1.4, P, 18), { tone: "hi" });
  }
  return { ...K, u, X0, X1, XS, HALF, DEEP, MAG, FULC, DIAL, PITCH, vinyl, seat, restAt, lever, dial };
}
