// Everything around the lock: the bench plate, the stand, the key rack, and the bolt with its two plates.
export const BASE = { x: -39, y: -15, w: 90, d: 38.4, r: 3 };
export const FLOOR = -22;                                          // the top of the bench plate
export const HOME = { right: 15, wrong: 20 }, PARK = { dx: 12, dz: -8.5 };    // where each key waits in the rack
export function makeFrame(k, G, P, T, M) {
  const { S, L, line, named, plate, solid, recess, box, basis, arc, loopOn, screw, edge, tint, X, Y, Z, at, V } = T, { R, CRANK, BOLT, FACE, STRIKE } = M, RAD = Math.PI / 180;
  const flat = (z) => basis([0, 0, z], X, Y, Z), front = (y) => basis([0, y, 0], X, Z, Y), end = (x) => basis([x, 0, 0], Y, Z, X);
  const rounded = (x0, x1, y0, y1, r, n = 5) => [...arc(x1 - r, y1 - r, r, 0, 90, n), ...arc(x0 + r, y1 - r, r, 90, 180, n), ...arc(x0 + r, y0 + r, r, 180, 270, n), ...arc(x1 - r, y0 + r, r, 270, 360, n)];
  const far = (a, b) => k.depthOf([...a, 0], P) - k.depthOf([...b, 0], P);
  const alongX = (x, up = 0) => G.frameOf([x, 0, 0], X, [0, Math.sin(up * RAD), Math.cos(up * RAD)], [0, -Math.cos(up * RAD), Math.sin(up * RAD)]);
  const turnedX = (x0, x1, r, style, inner) => S(G.disc(x0, x1, r, G.frameOf([0, 0, 0], X, Y, Z), P, { steps: 40 }), { tone: "mid", ...style, inner });

  // ---- bench plate on four feet, with a ruler strip whose ticks are millimetres
  function base() {
    const out = [`<path class="iso-halo" d="${k.haloOf(BASE, FLOOR - 6, 6, P)}"/>`];
    const feet = k.corners(BASE, 6).sort(far);
    out.push(feet.map(([x, y]) => S(k.cylinder(x, y, 2.6, FLOOR - 6, 0.7, P, 30), { tone: "lo" }) + S(k.cylinder(x, y, 2, FLOOR - 5.3, 1.9, P, 30), { tone: "mid" })).join(""));
    out.push(S(k.slabOf(BASE, FLOOR - 3.4, 3.4, P, 8, 0.4), { tone: "mid", inner: L(k.sideSeam(BASE, FLOOR - 2.5, P, 8), { tone: "faint" }) }));
    out.push(L(k.planOutline(k.insetPlan(BASE, 1.2), FLOOR, P), { tone: "faint" }));
    out.push(k.corners(BASE, 3.4).map(([x, y]) => screw(flat(FLOOR), x, y, 1, 25)).join(""));
    const strip = { x: -19, y: 18.4, w: 47, d: 3.4, r: 0.4 };
    out.push(S(k.slabOf(strip, FLOOR, 0.35, P, 3), { tone: "lo", crease: "lo" }));
    const edgeY = strip.y + strip.d, tick = (i, len) => line([strip.x + 1 + i, edgeY, FLOOR + 0.35], [strip.x + 1 + i, edgeY - len, FLOOR + 0.35]), marks = Array.from({ length: strip.w - 1 }, (_, i) => i);
    out.push(L(marks.filter((i) => i % 5).map((i) => tick(i, 0.8)).join(""), { tone: "lo" }), L(marks.filter((i) => i % 5 === 0).map((i) => tick(i, i % 10 ? 1.15 : 1.55)).join(""), { tone: "mid" }));
    return named("base", out.join(""));
  }
  // ---- the stand: two cradles cut flush with the lock, on a foot bar
  function stand() {
    const bar = { x: -15.6, y: -9.5, w: 31, d: 17, r: 1.4 }, out = [];
    out.push(S(k.slabOf(bar, FLOOR, 2.2, P, 5, 0.25), { tone: "mid", inner: "" }));
    out.push([[-13.6, 4.6], [13.4, 4.6], [13.4, -7.4]].map(([x, y]) => screw(flat(FLOOR + 2.2), x, y, 0.85, 70)).join(""));
    const curve = arc(0, 0, R.shell, 270, 215, 12), web = [...curve, [-7.6, FLOOR + 2.2], [0, FLOOR + 2.2]];
    for (const [x0, x1] of [[-14.4, -9.4], [6.4, 11.4]]) {
      out.push(solid(plate(web, basis([0, 0, 0], Y, Z, X), x0, x1, { tone: "mid", crease: "lo" })));
      const F = basis([0, 0, 0], X, Z, Y), m = (x0 + x1) / 2;
      out.push(screw(F, m, -17.4, 0.8, 50), screw(F, m, -11.2, 0.8, 110));
    }
    return named("stand", out.join(""));
  }
  // ---- the bolt's open case, on two short posts
  function boltCase() {
    const out = [], { x0, x1, z0, z1 } = BOLT, y0 = -15, y1 = FACE.y0;
    for (const y of [-10, 3]) { const x = (x0 + x1) / 2; out.push(S(k.cylinder(x, y, 3.2, FLOOR, 1, P, 30), { tone: "lo" }), S(k.cylinder(x, y, 2, FLOOR + 1, z0 - 1.4 - FLOOR - 1, P, 26), { tone: "mid", inner: L(k.sideArc(x, y, 2, FLOOR + 3, P, 18) + k.sideArc(x, y, 2, -3, P, 18), { tone: "faint" }) })); }
    out.push(box(x0 - 1.7, x0 - 0.3, y0, y1, z0 - 1.4, z1 + 1.6, { onX: screw(end(x0 - 0.3), -13, 11.6, 0.7, 20) }));
    out.push(box(x0 - 0.3, x1, y0, y0 + 1.4, z0 - 1.4, z1 + 1.6));
    out.push(box(x0 - 0.3, x1, y0 + 1.4, y1, z0 - 1.4, z0 - 0.05));
    return named("case", out.join(""));
  }
  // ---- the bolt. from: draw only what lies past this y, so plates can be layered between its stretches
  function bolt(deg, from = -1e9) {
    const yc = M.boltAt(deg), a = Math.max(yc + BOLT.tail, from), b = yc + BOLT.tip, { x0, x1, z0, z1 } = BOLT;
    if (b - a < 0.01) return "";
    const E = end(x1), slotY = [yc - 1.45, yc + 1.45], zs = [4.4, 10.2];
    const onX = slotY[0] >= a ? recess(E, [...slotY, ...zs], 5, { cls: "lk-slot", rim: "hi" }) : "";
    const mark = (y) => (y > a ? line([x1, y, z0], [x1, y, z1], [x0, y, z1]) : ""), nose = front(b);
    const onY = L(loopOn(nose, rounded(x0 + 0.9, x1 - 0.9, z0 + 0.9, z1 - 0.9, 0.5, 3)), { tone: "lo" });
    return named("bolt", box(x0, x1, a, b, z0, z1, { tone: "hi", open: from > yc + BOLT.tail, onX, onY, onTop: L(mark(b - 1.2) + mark(b - 13.2), { tone: "lo" }) }));
  }
  // ---- the crank on the back of the plug, and the pin that works the bolt
  function crank(deg) {
    const up = 45 - deg, F = alongX(BOLT.x1 + 2, up), c = [CRANK.r * Math.sin(up * RAD), CRANK.r * Math.cos(up * RAD)], id = T.nextId();
    const PF = G.frameOf([0, ...c], X, Y, Z), hull = k.pathOf(G.hullOf([BOLT.x1, BOLT.x1 + 2.1].flatMap((s) => Array.from({ length: 24 }, (_, i) => at(G.pointOf(PF, s, CRANK.pin + 0.08, (i * Math.PI) / 12))))), true);
    const mouth = loopOn(end(BOLT.x1), [[c[0] - 1.45, 4.4], [c[0] + 1.45, 4.4], [c[0] + 1.45, 10.2], [c[0] - 1.45, 10.2]]);
    const pin = `<clipPath id="${id}"><path d="${hull}"/><path d="${mouth}"/></clipPath><g clip-path="url(#${id})">${S(G.disc(BOLT.x1 - 4, BOLT.x1 + 2, CRANK.pin, PF, P, { steps: 26 }), { tone: "hi" })}</g>`;
    const arm = S(G.prismOf(F, G.stadium(3.5, 2.3, CRANK.r, 30), 0, 2, P), { tone: "hi" }) + L(G.circleOf(PF, BOLT.x1 + 4, CRANK.pin, P, 26), { tone: "mid" });
    return named("pin", pin) + named("crank", arm);
  }
  // the plug's tail: a shaft through the crank, a nut, and the clip that holds the plug in the shell
  function tail() {
    const F = G.frameOf([0, 0, 0], X, Y, Z);
    return named("tail", S(G.disc(BOLT.x1 + 4, R.back - 1.2, 2, F, P, { steps: 30 }), { tone: "hi", inner: L(G.arcOf(F, -19.4, 2, P) + G.arcOf(F, -18.6, 2, P), { tone: "lo" }) }) + S(G.disc(R.back - 1.2, R.back, 7.4, F, P, { steps: 52 }), { tone: "mid" }));
  }
  // ---- a plate on edge with a window the bolt slides through
  function windowed(name, { y0, y1 }, zLo, zHi, screws) {
    const { x0, x1, z0, z1 } = BOLT, g = 0.12, a = x0 - 3.2, b = x1 + 3.2, B = basis([0, 0, 0], X, Z, Y);
    const win = [[x0 - g, z0 - g], [x1 + g, z0 - g], [x1 + g, z1 + g], [x0 - g, z1 + g]], outer = rounded(a, b, zLo, zHi, 1.4);
    const face = front(y1), on = screws.map((z) => L(loopOn(face, arc((a + b) / 2, z, 1.7, 0, 345, 23)), { tone: "lo" }) + screw(face, (a + b) / 2, z, 1.15, 40)).join("");
    const p = plate(outer, B, y0, y1, { holes: [win], tone: "hi", on, crease: "lo" });
    return { well: named(name, p.well), body: named(name, p.body) };
  }
  const edgePlate = windowed("faceplate", FACE, -4, 19.5, [16, -0.9]), strike = windowed("strike", STRIKE, -6, 21, [17.2, -2.6]);
  function jamb() {                                                // the stub of door frame the strike plate is fixed to
    const x0 = BOLT.x0 - 4, x1 = BOLT.x1 + 4, y0 = STRIKE.y0 - 1.5, y1 = STRIKE.y1 + 3.5, z = -6;
    const grain = [[0.22, 0.3], [0.5, 0.46], [0.78, 0.74]].map(([u, v]) => line([x1, y0 + (y1 - y0) * u, FLOOR], [x1, y0 + (y1 - y0) * v, z])).join("") + [0.2, 0.42, 0.63, 0.85].map((u, i) => line([x0 + (x1 - x0) * u, y1, FLOOR], [x0 + (x1 - x0) * (u + (i % 2 ? 0.03 : -0.03)), y1, z])).join("");
    return named("jamb", box(x0, x1, y0, y1, FLOOR, z, { onY: L(grain, { tone: "faint" }) }));
  }
  function boltGroup(deg) {                                        // the bolt and every plate it passes, back to front
    return { first: bolt(deg) + crank(deg), middle: edgePlate.well + bolt(deg, FACE.y0) + edgePlate.body + bolt(deg, FACE.y1), last: strike.well + bolt(deg, STRIKE.y0) + strike.body + bolt(deg, STRIKE.y1) };
  }
  // ---- the rack: a block with two slots, drawn as cheeks so a key can slide down between them
  const RACK = { x0: 33, x1: 43, top: -14.6, floor: -19.6 }, gap = 1.15, [A, B] = [HOME.right, HOME.wrong], lip = 1.5;
  const rack = {
    floor: () => named("rack", box(RACK.x0, RACK.x1, A - gap - lip, B + gap + lip, FLOOR, RACK.floor)),
    cheeks: [[A - gap - lip, A - gap], [A + gap, B - gap], [B + gap, B + gap + lip]].map(([y0, y1], i) => named("rack", box(RACK.x0, RACK.x1, y0, y1, i === 2 ? FLOOR : RACK.floor, RACK.top, { onY: i === 2 ? screw(front(y1), RACK.x0 + 2, -18.3, 0.7, 15) + screw(front(y1), RACK.x1 - 2, -18.3, 0.7, 80) : "" }))),
  };
  return { base, stand, boltCase, bolt, crank, tail, boltGroup, jamb, rack, RACK, flat, front, end, rounded, box };
}
