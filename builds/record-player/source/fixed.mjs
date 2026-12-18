// The turntable's parts that don't swing with the arm, each as { name, svg, foot, z0 }. `foot` is its convex outline
// seen from above and `z0` its underside: enough to work out which part hides which while they fall.
export function makeFixed(k, G, P, T, MODEL, uid = "rp") {
  const { S, L, D, at, box3, C, PIVOT, Z, MOTOR, KNOB, plane } = T, f2 = (v) => v.toFixed(2), TAU = Math.PI * 2;
  const PLINTH = { x: -128, y: -98, w: 224, d: 196, r: 9 };
  const disc = (x, y, r, n = 28) => Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * TAU), y + r * Math.sin((i / n) * TAU)]);
  const rect = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const halo = `<path class="iso-halo" d="${k.haloOf(PLINTH, -36, 20, P)}"/>`;

  // cone feet that keep footsteps out of the needle
  const feet = k.corners(PLINTH, 22).sort((a, b) => k.depthOf([...a, 0], P) - k.depthOf([...b, 0], P)).map(([x, y], i) => ({ name: "foot" + i, foot: disc(x, y, 9), z0: -36, svg: S(k.cylinder(x, y, 9, -36, 2, P, 36), { tone: "lo" }) + S(k.cylinder(x, y, 7.4, -34, 5, P, 32), { tone: "mid" }) + L(k.sideArc(x, y, 7.4, -31.6, P, 28), { tone: "faint" }) }));
  const screws = k.corners(PLINTH, 9);
  const plinth = { name: "plinth", foot: rect(-128, 96, -98, 98), z0: -29, svg:
    S(k.slabOf(PLINTH, -29, 29, P, 9, 1.4), { tone: "mid", inner: L([-21, -12, -9.5].map((z) => k.sideSeam(PLINTH, z, P, 9)).join(""), { tone: "faint" }) }) + L(k.planOutline(k.insetPlan(PLINTH, 3.4), 0, P), { tone: "lo" }) +
    L(screws.map(([x, y]) => k.ring(x, y, 2.3, 0, P, 18)).join(""), { tone: "lo" }) + D(screws.map(([x, y]) => [x, y, 0]), { size: 0.7 }) +
    L(k.ring(C[0], C[1], 86, 0, P, 120), { tone: "lo" }) + L(k.ring(MOTOR[0], MOTOR[1], 13.4, 0, P, 44), { tone: "lo" }) };
  // lid hinges along the back edge
  const hinges = [-92, 18].map((x, i) => ({ name: "hinge" + i, foot: rect(x - 1, x + 17, -97, -89), z0: 0, svg: S(box3(x, x + 16, -97, -89, 0, 5), { tone: "mid" }) + S(G.disc(x - 1, x + 17, 2, G.frameOf([0, -93, 6], [1, 0, 0], [0, 1, 0], [0, 0, 1]), P, { steps: 20 }), { tone: "mid" }) + D([[x + 3, -90.6, 5], [x + 13, -90.6, 5]], { size: 0.6 }) }));
  const motor = { name: "motor", foot: disc(MOTOR[0], MOTOR[1], 12), z0: 0, svg: S(k.cylinder(MOTOR[0], MOTOR[1], 12, 0, 5, P, 48, 0.6), { tone: "mid" }) + D([0.4, 2.5, 4.6].map((g) => [MOTOR[0] + 10 * Math.cos(g), MOTOR[1] + 10 * Math.sin(g), 5]), { size: 0.6 }) };
  // speed knob plate with its three positions
  const [kx, ky] = KNOB, mark = (i) => { const g = Math.PI / 2 - (i - 1) * 0.75; return [g, kx + 14.4 * Math.cos(g), ky + 14.4 * Math.sin(g)]; };
  let dialSvg = S(k.cylinder(kx, ky, 12, 0, 1.4, P, 56), { tone: "mid" });
  for (let i = 0; i < 3; i++) { const [g] = mark(i); dialSvg += L(k.lineOnTop([kx + 9.6 * Math.cos(g), ky + 9.6 * Math.sin(g)], [kx + 12 * Math.cos(g), ky + 12 * Math.sin(g)], 1.4, P), { tone: "mid" }); }
  for (const [i, s, dx] of [[0, "0", -1.5], [1, "33", 0], [2, "45", 2.5]]) { const [, x, y] = mark(i); dialSvg += k.faceTextSvg(k.topMatrix([x + dx, y + 3.6], 0, P, "x"), s, { size: 5, tone: "mid", anchor: "middle" }); }
  const dial = { name: "dial", foot: disc(kx, ky, 12), z0: 0, svg: dialSvg };
  // the adapter for big-holed 45s, on its own post
  const [ax, ay] = [76, 22];
  const adapter = { name: "adapter", foot: disc(ax, ay, 10.4), z0: 0, svg: S(k.cylinder(ax, ay, 10.4, 0, 1.2, P, 48), { tone: "lo" }) + S(k.cylinder(ax, ay, 8.6, 1.2, 3.6, P, 44, 1), { tone: "mid" }) + L(k.ring(ax, ay, 5, 4.8, P, 36), { tone: "lo" }) + S(k.cylinder(ax, ay, 1.5, 4.8, 1.6, P, 16), { tone: "mid" }) };
  // arm board: a round plate bolted to the deck, then the pillar
  const [px, py] = PIVOT, bolts = [0.5, 1.75, 3, 4.25, 5.5].map((g) => [px + 16 * Math.cos(g), py + 16 * Math.sin(g), 2.4]);
  const board = { name: "board", foot: disc(px, py, 19), z0: 0, svg: S(k.cylinder(px, py, 19, 0, 2.4, P, 64, 0.6), { tone: "mid" }) + L(bolts.map(([x, y]) => k.ring(x, y, 1.5, 2.4, P, 14)).join(""), { tone: "lo" }) + D(bolts, { size: 0.6 }) };
  const pillar = { name: "pillar", foot: disc(px, py, 11), z0: 2.4, svg: S(k.cylinder(px, py, 11, 2.4, 14, P, 48, 0.6), { tone: "mid" }) + L([6, 13].map((z) => k.sideArc(px, py, 11, z, P, 36)).join(""), { tone: "faint" }) + S(k.cylinder(px, py, 8, 16.4, 8, P, 40), { tone: "mid" }) };

  const [x, y] = C, r = T.RP;
  const platter = { name: "platter", foot: disc(x, y, r, 60), z0: Z.platter0, svg: S(k.cylinder(x, y, r, Z.platter0, Z.platter1 - Z.platter0, P, 144, 0.8), { tone: "hi" }) + L([6.4, 16.4].map((z) => k.sideArc(x, y, r, z, P, 120)).join(""), { tone: "faint" }) };
  const mat = { name: "mat", foot: disc(x, y, r - 1, 60), z0: Z.platter1, svg: S(k.cylinder(x, y, r - 1, Z.platter1, Z.mat - Z.platter1, P, 144), { tone: "mid" }) };
  // the spindle above height z, drawn over whatever has been threaded onto it
  const spindle = (z) => (z > Z.record + 5 ? "" : S(k.cylinder(x, y, 1.9, z, Z.record + 5 - z, P, 20), { tone: "hi" }) + S(G.sphereOf([x, y, Z.record + 5], 1.9, P, { steps: 24 }), { tone: "hi", crease: "none" }));

  // the record, drawn flat in its own plane so the label can turn with one attribute
  const R = MODEL.R.record * T.U, U = T.U, circle = (q, cls) => `<circle class="${cls}" r="${f2(q * U)}"/>`;
  const gaps = [146, 128, 112.5, 95, 79, 60.3], rings = [];
  for (let i = 0; i < gaps.length - 1; i++) for (let q = gaps[i] - 1.6; q > gaps[i + 1] + 1.6; q -= 1.75) rings.push(circle(q, "rp-ring"));
  const wedge = (g, half) => { const R0 = 60 * U, R1 = 149 * U, p = (q, a) => `${f2(q * Math.cos(a))} ${f2(q * Math.sin(a))}`; return `M${p(R0, g - half)}L${p(R1, g - half)}A${f2(R1)} ${f2(R1)} 0 0 1 ${p(R1, g + half)}L${p(R0, g + half)}A${f2(R0)} ${f2(R0)} 0 0 0 ${p(R0, g - half)}Z`; };
  const sheen = [-0.72, -0.72 + Math.PI].flatMap((g) => Array.from({ length: 16 }, (_, i) => 0.46 * (1 - i / 16) ** 1.25).map((h) => `<path class="rp-sheen" d="${wedge(g, h)}"/>`)).join("");
  const rays = Array.from({ length: 13 }, (_, i) => { const a = 0.12 + (i * (Math.PI - 0.24)) / 12; return `M${f2(10 * Math.cos(a))} ${f2(10 * Math.sin(a))}L${f2(23.4 * Math.cos(a))} ${f2(23.4 * Math.sin(a))}`; }).join("");
  const label = `<circle class="rp-label" r="27.5"/><path class="rp-half" d="M-24.6 0A24.6 24.6 0 0 0 24.6 0Z"/><path class="rp-ray" d="${rays}"/><circle class="rp-inkline" r="24.6"/><circle class="rp-label" r="8"/><circle class="rp-inkline" r="8"/><circle class="rp-half" r="1.9"/><path id="${uid}-arc" fill="none" d="M-17.6 0A17.6 17.6 0 0 1 17.6 0"/><text class="rp-text" font-size="5.2" letter-spacing=".5"><textPath href="#${uid}-arc" startOffset="50%" text-anchor="middle">SIDE A · 33⅓ RPM</textPath></text><text class="rp-text" font-size="3" x="0" y="-10.4" text-anchor="middle" letter-spacing=".3">STEREO</text>`;
  const record = { name: "record", foot: disc(x, y, R, 60), z0: Z.mat, svg: `<g class="rp-vinyl">${S(k.cylinder(x, y, R, Z.mat, Z.record - Z.mat, P, 160), { tone: "hi" })}<g transform="${plane([x, y, Z.record])}"><circle class="rp-disc" r="${f2(R)}"/>${rings.join("")}${gaps.map((q) => circle(q, "rp-gap")).join("")}${sheen}</g></g><g transform="${plane([x, y, Z.record])}"><g data-spin>${label}</g></g>` };

  const g = T.TO_SPINDLE - MODEL.REST, F = T.armFrame(MODEL.REST, 0), p = [px + 66 * Math.cos(g), py + 66 * Math.sin(g)];
  const prong = (w) => S(T.block([p[0], p[1], 0], [0, 0, 1], F.a, F.b, 29, 38, -1.6, 1.6, w - 0.7, w + 0.7), { tone: "mid" });
  const rest = { name: "rest", foot: disc(p[0], p[1], 4.7), z0: 0, svg: S(k.cylinder(p[0], p[1], 4.6, 0, 1.6, P, 30), { tone: "mid" }) + S(k.cylinder(p[0], p[1], 2, 1.6, 26, P, 18), { tone: "mid" }) + S(T.block([p[0], p[1], 0], [0, 0, 1], F.a, F.b, 27, 29, -2, 2, -4.6, 4.6), { tone: "mid" }) + [-4, 4].sort((a, b) => (a - b) * Math.sign(G.dot3(F.b, T.V))).map(prong).join("") };
  return { PLINTH, halo, feet, plinth, hinges, motor, dial, adapter, board, pillar, platter, mat, record, rest, spindle, disc, rect };
}
