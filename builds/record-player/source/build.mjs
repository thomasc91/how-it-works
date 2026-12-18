import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as MODEL from "./model.mjs";
import { makeDeck, makeGroove } from "./parts.mjs";
import { makeFixed } from "./fixed.mjs";
import { makeDrop, clashes, STAGES } from "./drop.mjs";

const HERE = dirname(fileURLToPath(import.meta.url)), KIT = join(HERE, "..", "..", "..", "anatomy", "kit");
const load = (f) => import(pathToFileURL(f).href);
const k = await load(join(KIT, "iso-kit.mjs")), G = await load(join(KIT, "lathe.mjs"));
const f2 = (v) => v.toFixed(2), TAU = Math.PI * 2;

// ================================================================== Fig 1
const W1 = 640, H1 = 450, PLINTH = { x: -128, y: -98, w: 224, d: 196, r: 9 };
const P1 = k.fitProjection([...k.boxCorners(PLINTH, -36, 0), [58, -71, 52], [66, -100, 46]], W1, H1, { pad: 14, azimuth: 62, elevation: 38 });
const T = makeDeck(k, G, P1, MODEL), { C, Z } = T;
const F = makeFixed(k, G, P1, T, MODEL), draw = (...l) => l.flat().map((i) => i.svg).join("");
const A0 = T.arm(MODEL.REST, 0), B0 = T.belt(MODEL.LP, 60), PU = T.pulley(0.5);
const fig1 = k.figureSvg({
  width: W1, height: H1,
  label: "A belt-drive record player seen from above and in front. A small motor at the front left drives a heavy platter through a rubber belt. A black record lies on the platter. A long arm with a counterweight pivots at the back right and carries a needle at its end. A speed knob is at the front right.",
  body: [F.halo, draw(F.feet, F.plinth, F.hinges, F.motor, F.dial, F.adapter, F.board, F.pillar), `<g data-belt-back>${B0.back}</g>`, draw(F.platter, F.mat, F.record), F.spindle(Z.record), PU.steps, `<g data-belt>${B0.front}</g>`, `<g data-cap>${PU.cap}</g>`,
    draw(F.rest), `<g data-lever>${T.lever(0)}</g>`, `<g data-cue>${T.cue(0)}</g>`,
    `<defs><clipPath id="rp-on"><path d="${k.ring(C[0], C[1], MODEL.R.record * T.U, Z.record, P1, 120)}"/></clipPath><clipPath id="rp-off"><path clip-rule="evenodd" d="${k.planOutline(PLINTH, 0, P1)}${k.ring(C[0], C[1], MODEL.R.record * T.U, Z.record, P1, 120)}"/></clipPath></defs><g clip-path="url(#rp-off)"><path class="rp-shadow" data-shadow-deck d="${A0.deckShadow}"/></g><g clip-path="url(#rp-on)"><path class="rp-shadow" data-shadow d="${A0.shadow}"/></g>`,
    `<g data-arm>${A0.svg}</g>`, `<g data-knob>${T.knob(0.02 - 0.75)}</g>`],
});

// ================================================================== Fig 2
const W2 = 640, H2 = 470, BASE = { x: -124, y: -104, w: 196, d: 208, r: 8 };
const P2 = k.fitProjection([...k.boxCorners(BASE, -62, -40), [-104, 30, 108], [-104, -30, 108]], W2, H2, { pad: 14, azimuth: 28, elevation: 37 });
const Q = makeGroove(k, G, P2, MODEL), q = Q;
function bench() {
  const out = [`<path class="iso-halo" d="${k.haloOf(BASE, -62, 14, P2)}"/>`];
  const depth = (a, b) => k.depthOf([...a, 0], P2) - k.depthOf([...b, 0], P2);
  for (const [x, y] of k.corners(BASE, 18).sort(depth)) out.push(q.S(k.cylinder(x, y, 7, -62, 1.6, P2, 28), { tone: "lo" }), q.S(k.cylinder(x, y, 5.4, -60.4, 5, P2, 28), { tone: "mid" }));
  out.push(q.S(k.slabOf(BASE, -55.4, 15.4, P2, 8, 1.4), { tone: "mid", inner: q.L(k.sideSeam(BASE, -51.6, P2, 8), { tone: "faint" }) }), q.L(k.planOutline(k.insetPlan(BASE, 3), -40, P2), { tone: "lo" }));
  const c = k.corners(BASE, 9);
  out.push(q.L(c.map(([x, y]) => k.ring(x, y, 2.2, -40, P2, 16)).join(""), { tone: "lo" }), q.D(c.map(([x, y]) => [x, y, -40]), { size: 0.7 }));
  out.push(q.S(q.box3(q.X0 - 3, q.X1 + 3, -q.HALF - 3, q.HALF + 3, -40, -q.DEEP), { tone: "mid" }));       // the bed the slice of record lies on
  return out.join("");
}
function meter(key, text) {
  const { l, r } = q.DIAL, [x, y] = key === "l" ? l : r, z = q.DIAL.z, top = z + 13, out = [];
  out.push(q.S(k.cylinder(x, y, 21, z, 2, P2, 60), { tone: "mid" }), q.S(k.cylinder(x, y, 19.4, z + 2, 11, P2, 60, 0.7), { tone: "hi", inner: q.L(k.sideArc(x, y, 19.4, z + 5, P2, 44), { tone: "faint" }) }), q.L(k.ring(x, y, 17.4, top, P2, 60), { tone: "lo" }));
  let minor = "", major = "";
  for (let i = -5; i <= 5; i++) { const g = (i / 5) * 0.95, p = (d) => [x - Math.cos(g) * d, y - Math.sin(g) * d], d = k.lineOnTop(p(17.4), p(i % 5 ? 15.6 : 14.4), top, P2); if (i % 5) minor += d; else major += d; }
  out.push(q.L(minor, { tone: "lo" }), q.L(major, { tone: "mid" }), k.faceTextSvg(k.topMatrix([x + 10.5, y + 3.4], top, P2, "y"), text, { size: 6, tone: "mid", anchor: "middle" }));
  return out.join("");
}
const coilAxis = (j) => G.unit3([0, j, -1]);
function stand() {                                                // iron frame behind the magnet
  const x = heart[0] - 12, z = heart[2];
  return q.S(q.box3(x - 7, x, -11, 11, -40, z - 36), { tone: "mid" }) + q.S(q.box3(x - 11, x + 5, -17, 17, -40, -36), { tone: "mid" }) + q.D([[x + 3, -14, -36], [x + 3, 14, -36]], { size: 0.8 }) + q.S(q.box3(x - 7, x, -34, 34, z - 36, z + 18), { tone: "mid" }) + q.D([[x, -29, z + 13], [x, 29, z + 13], [x, -29, z - 31], [x, 29, z - 31]], { size: 0.8, tone: "hi" });
}
const heart = q.lever(q.restAt).ends.magnet;
function coil(j) {
  const F = G.frameAlong(heart, coilAxis(j)), name = j > 0 ? "l" : "r";
  const ribs = Array.from({ length: 9 }, (_, i) => G.arcOf(F, 14.2 + i * 1.5, 7.4, P2)).join("");
  return `<g class="gr-coil" data-coil="${name}">${q.S(G.disc(9, 28, 3, F, P2, { steps: 22 }), { tone: "mid" })}${q.S(G.disc(11.6, 13, 9, F, P2, { steps: 36 }), { tone: "mid" })}${q.S(G.disc(13, 27, 7.4, F, P2, { steps: 36 }), { tone: "hi", inner: q.L(ribs, { tone: "mid" }) })}${q.S(G.disc(27, 28.4, 9, F, P2, { steps: 36 }), { tone: "mid" })}</g>`;
}
const curve = (pts) => k.pathOf(G.fillet(pts, 9, 8).map((p) => k.iso(p, P2)));
function wire(j) {                                                // two leads from each coil to its meter
  const name = j > 0 ? "l" : "r", [dx, dy] = q.DIAL[name], e = G.add3(heart, G.mul3(coilAxis(j), 26));
  return `<g class="gr-wire" data-wire="${name}">${[0, 3.4].map((o) => `<path d="${curve([[e[0] + 3 - o, e[1] + j * 6, e[2] - 4], [e[0] + 3 - o, j * (74 + o), e[2] - 16], [e[0] + 3 - o, j * (74 + o), -39.6], [dx - 20.6, j * (74 + o), -39.6]])}"/>`).join("")}</g>`;
}
function bulkhead() {                                             // the plate that holds the rubber ring
  const [x, , z] = q.FULC, F = G.frameAlong(q.FULC, q.lever(q.restAt).ends.a), B = G.frameAlong(q.FULC, G.mul3(F.a, -1));
  const posts = (j) => q.S(q.box3(x - 5, x + 5, j * 58 - 5, j * 58 + 5, -40, z - 9), { tone: "mid" }) + q.S(q.box3(x - 8, x + 8, j * 58 - 8, j * 58 + 8, -40, -36.6), { tone: "mid" });
  const bar = q.S(q.box3(x - 5, x + 5, -63, 63, z - 9, z + 9), { tone: "mid" }) + q.D([[x + 5, -60, z], [x + 5, -55, z], [x + 5, 55, z], [x + 5, 60, z]], { size: 0.9, tone: "hi" });
  const ring = q.S(G.disc(4, 9, 8.6, B, P2, { steps: 44 }), { tone: "hi", inner: q.L(G.arcOf(B, 6.4, 8.6, P2), { tone: "lo" }) }) + q.L(G.circleOf(B, 9, 6.6, P2, 36), { tone: "lo" });
  return { right: posts(-1), left: posts(1), bar: bar + ring };
}
const bh = bulkhead(), lev = q.lever(q.restAt), wave0 = MODEL.waveLength(MODEL.grooveSpeed(MODEL.radiusAt(0), MODEL.LP));
const fig2 = k.figureSvg({
  width: W2, height: H2,
  label: "A magnified slice of a record with three V-shaped grooves. A diamond needle rests in the middle groove. It hangs from a thin rod that passes through a rubber ring to a small magnet. Two coils of wire sit below the magnet, one to each side, and each is wired to its own meter, left and right.",
  body: [bench(), wire(-1), meter("r", "RIGHT"), `<g data-hand-r>${q.dial("r", 0)}</g>`, stand(), coil(-1), coil(1), `<g data-magnet>${lev.magnet}</g>`, bh.right, `<g class="rp-vinyl" data-vinyl>${q.vinyl(0, wave0, 1, 1)}</g>`,
    wire(1), bh.left, bh.bar, `<g data-rod>${lev.rod}</g>`, `<g data-needle>${lev.front}</g>`, meter("l", "LEFT"), `<g data-hand-l>${q.dial("l", 0)}</g>`],
});

// ================================================================== Fig 3: the same turntable, falling into place
const W3 = 640, H3 = 560, P3 = k.fitProjection([...k.boxCorners(PLINTH, -36, 0), [-60, -90, 118], [60, -90, 150]], W3, H3, { pad: 14, azimuth: 62, elevation: 38 });
const T3 = makeDeck(k, G, P3, MODEL), F3 = makeFixed(k, G, P3, T3, MODEL, "dr"), DROP = makeDrop(T3, F3, G, MODEL), belt3 = T3.belt(MODEL.LP, 60), arm3 = T3.armParts(MODEL.REST);
console.log("assembly:", DROP.list.length, "parts, order loops:", DROP.list.loops.length ? DROP.list.loops : 0, "clashes:", clashes(DROP.list).length ? clashes(DROP.list) : 0);
const slot = (n, svg = "") => `<g data-slot="${n}">${svg}</g>`;
const fig3 = k.figureSvg({
  width: W3, height: H3,
  label: "The record player being put together. Each part falls straight down and lands on the one below it: feet, plinth, motor, platter, belt, mat, record, arm, counterweight and controls.",
  body: [`<g data-halo>${F3.halo}</g>`, ...DROP.list.filter((i) => !i.live).map((i) => {
    const g = `<g class="dr-it" data-d="${i.name}">${i.svg}</g>`;
    if (i.name === "platter") return slot("beltBack", T3.beltFar()) + g + slot("pin0");
    if (i.name === "mat") return g + slot("pin1");
    if (i.name === "record") return g + slot("pin2");
    if (i.name === "cap") return slot("beltOver", T3.beltFar()) + slot("beltFront", belt3.front) + g;
    if (i.name === "weight") return slot("tail", arm3.tail) + g + slot("stub");
    return g;
  })],
});
const DROPS = { parts: DROP.list.map(({ name, t0, slide }) => ({ name, t0: +t0.toFixed(3), slide })), starts: DROP.starts, total: DROP.total, names: STAGES.map((x) => x.name) };

// ================================================================== page
const namesOf = (file) => [...readFileSync(file, "utf8").matchAll(/^export (?:const|function) (\w+)/gm)].map((m) => m[1]).join(", ");
const inline = (file) => `(() => {${readFileSync(file, "utf8").replace(/^import .*$/gm, "").replace(/^export /gm, "")}\nreturn { ${namesOf(file)} };})()`;
const script = `const k = ${inline(join(KIT, "iso-kit.mjs"))};
const { cameraOf, iso, pathOf } = k;
const G = ${inline(join(KIT, "lathe.mjs"))};
const MODEL = ${inline(join(HERE, "model.mjs"))};
const { makeDeck, makeGroove } = ${inline(join(HERE, "parts.mjs"))};
const { makeFixed } = ${inline(join(HERE, "fixed.mjs"))};
const DROPFN = ${inline(join(HERE, "drop.mjs"))};
const P1 = ${JSON.stringify(P1)}, P2 = ${JSON.stringify(P2)}, P3 = ${JSON.stringify(P3)}, DROPS = ${JSON.stringify(DROPS)};
${readFileSync(join(HERE, "live.js"), "utf8")}
${readFileSync(join(HERE, "drop-live.js"), "utf8")}`;
const stage = (cls, svg, label) => `<div class="iso-stage ${cls}" tabindex="0" role="button" aria-label="${label}">${svg}</div>`;
const plate1 = k.plateHtml({ fig: "Fig 1", title: "Belt-drive turntable", hint: "Click or space to play", readout: "stopped", body: stage("rp-stage", fig1, "Record player. Press Space to play or stop. Left and right arrows move the needle across the record.") });
const plate2 = k.plateHtml({ fig: "Fig 2", title: "Needle in the groove", hint: "Click to change channel", readout: "waiting for the needle", body: stage("gr-stage", fig2, "Close-up of the needle in the groove. Press Space to switch between both channels, left only and right only.") });
const plate3 = k.plateHtml({ fig: "Fig 3", title: "Assembly", hint: "Click or space to build", readout: "finished", body: stage("dr-stage", fig3, "The record player being assembled. Press Space to build it again. Left and right arrows move through the build.") });
const html = readFileSync(join(HERE, "page.html"), "utf8").replace("<!--fig1-->", plate1).replace("<!--fig2-->", plate2).replace("<!--fig3-->", plate3).replace("<!--stages-->", STAGES.map((x, i) => `<li data-stage="${x.id}"><button type="button"><b>${i + 1} ${x.name}</b><span>${x.text}</span></button></li>`).join(""));
const ABOUT = "An interactive drawing of a belt-drive record player. Press play and the arm swings over, the needle drops and the record turns. A second figure magnifies the needle in the groove and shows how two groove walls carry the left and right channels. Change the speed, move the needle across the side, and turn on sound. A third figure drops the parts into place in an adjustable number of seconds. Fine-line isometric technical illustration, also called a turntable or vinyl explainer.";
const page = k.pageHtml({ title: "How a record player works", theme: "light", body: `<style>html{color-scheme:light}${readFileSync(join(HERE, "page.css"), "utf8")}</style>${html}`, script, width: 720 }).replace("</title>", `</title><meta name="claude:search" content="${ABOUT}">`);
writeFileSync(join(HERE, "..", "index.html"), page);
console.log("wrote record-player.html", (page.length / 1024).toFixed(0) + " KB", "scales", f2(k.cameraOf(P1).k), f2(k.cameraOf(P2).k));
