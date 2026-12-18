import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as MODEL from "./model.mjs";
import { makeParts } from "./parts.mjs";
import { makeFrame } from "./frame.mjs";
import { makeAssembly, STEPS } from "./assembly.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const KIT = join(HERE, "..", "..", "..", "anatomy", "kit");
const load = (f) => import(pathToFileURL(f).href);
const k = await load(join(KIT, "iso-kit.mjs")), G = await load(join(KIT, "lathe.mjs"));

const THEME = process.argv.includes("--dark") ? "dark" : "light";
const WIDTH = 640, HEIGHT = 690;
const PLATE = { x: -118, y: -67, w: 196, d: 152, r: 8 };
const P = k.fitProjection([...k.boxCorners(PLATE, -17, 0), [-182, 0, 146], [-112, 0, 292], [-20, 0, 338]], WIDTH, HEIGHT, { pad: 16, azimuth: 63, elevation: 26 });
const T = makeParts(k, G, P, MODEL);
const F = makeFrame(k, G, P, T), draw = (items) => items.map((i) => i.svg).join("");
// ------------------------------------------------------------------ first frame, page
const first = MODEL.cocked();
const pose = { a: first.q[0], h: first.q[1], pin: 37, tonnes: 5, hook: 0, stone: MODEL.stoneOf(first.q) };
const rope0 = T.winchRope(T.REST_AT, 0.25);
const mask = `<defs><filter id="tr-soft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="9"/></filter><mask id="tr-edge" maskUnits="userSpaceOnUse" x="0" y="-40" width="${WIDTH}" height="${HEIGHT + 60}"><rect x="18" y="-14" width="${WIDTH - 36}" height="${HEIGHT}" fill="#fff" filter="url(#tr-soft)"/></mask></defs>`;
const svg = k.figureSvg({
  width: WIDTH, height: HEIGHT,
  label: "A counterweight trebuchet on a bench plate. A long beam turns on an axle between two timber A-frames. Its short end carries a box of stones; its long end carries a sling that holds a round stone in a trough. Fired, the box falls, the long arm whips up, the sling swings round faster still and slips off a bent iron finger, and the stone flies. A marker on the front rule shows how far it went.",
  body: [
    mask, F.plate(), draw(F.ground()), draw(F.side(-1)), draw(F.trough()),
    `<g mask="url(#tr-edge)"><g data-trail></g></g>`,
    `<g data-movers>${T.movers(pose)}</g>`,
    `<g mask="url(#tr-edge)"><g data-ball></g></g>`,
    `<g data-rope-far>${rope0[0]}</g>`,
    draw(F.side(1)), draw(F.tools()), draw(F.stones()), draw(F.winch()), `<g data-rope>${rope0[1]}</g>`, `<g data-wheel>${T.wheelSvg(0.4)}</g>`,
    `<g data-pegs></g><g data-marker>${T.markerSvg(0)}</g>`,
  ],
});

// ------------------------------------------------------------------ the assembly: the same parts, each in its own group
const W2 = 640, H2 = 560;
const P2 = k.fitProjection([...k.boxCorners(F.PLATE, -17, 0), [40, 0, 250], [-110, 0, 130]], W2, H2, { pad: 16, azimuth: 63, elevation: 26 });
const T2 = makeParts(k, G, P2, MODEL, "as"), F2 = makeFrame(k, G, P2, T2);
const A = makeAssembly(T2, F2, { ...pose, beam: T2.beamItem(pose.a, pose.pin).item });
const built = A.list.map((p, i) => {
  if (p.live) return `<g data-live="${p.name}"></g>`;
  if (p.name === "cords") return `<g data-live="cords"></g>`;
  const g = `<g class="as-it" data-p="${i}">${p.svg}</g>`;
  if (p.name === "near.washer") return `<g data-live="axleOut1"></g>${g}<g data-live="axleOut2"></g>`;
  return p.name === "near.sill" ? `<g data-live="rocks"></g>${g}` : g;
});
const svg2 = k.figureSvg({
  width: W2, height: H2,
  label: "The same trebuchet being put together on its bench plate: ground timbers, two A-frames, sloping shores, the beam with its iron hoops, the axle, the box of stones, the winch and hook, and last the sling and stone.",
  body: [F2.plate(), ...built],
});
const ASSEMBLY = { parts: A.list.map(({ name, t0 = 1e9, d = 1, from = [0, 0, 0], ride }) => ({ name, t0: +t0.toFixed(3), d, from: from.map((v) => +v.toFixed(2)), ride })), starts: A.starts, total: A.total, lower: A.lower, axle: A.axle, fill: A.fill, hook: A.hook, cords: A.cords, names: STEPS.map((x) => x.name) };
const fig2 = `<section class="as-part"><h2 class="as-title">How it goes together</h2><p>The same machine, built from the ground up in eight stages.</p>` + k.plateHtml({
  fig: "Fig 2", title: "Assembly", hint: "Click or space to play", readout: "ready to fire",
  body: `<div class="iso-stage as-stage" tabindex="0" role="button" aria-label="Assembly of the trebuchet. Press Space to play or pause. Left and right arrows move through the build.">${svg2}</div>`,
}) + `<div class="as-bar"><button id="as-play" type="button">Build</button><input id="as-time" type="range" min="0" max="${A.total.toFixed(2)}" step="0.01" value="${A.total.toFixed(2)}" aria-label="Position in the build"></div><ol class="tr-steps as-steps">${STEPS.map((x, i) => `<li data-build="${x.id}"><button type="button"><b>${i + 1} ${x.name}</b><span>${x.text}</span></button></li>`).join("")}</ol></section>`;

const namesOf = (file) => [...readFileSync(file, "utf8").matchAll(/^export (?:const|function) (\w+)/gm)].map((m) => m[1]).join(", ");
const inline = (file) => `(() => {${readFileSync(file, "utf8").replace(/^import .*$/gm, "").replace(/^export /gm, "")}\nreturn { ${namesOf(file)} };})()`;
const script = `const k = ${inline(join(KIT, "iso-kit.mjs"))};
const { cameraOf, iso, pathOf } = k;
const G = ${inline(join(KIT, "lathe.mjs"))};
const MODEL = ${inline(join(HERE, "model.mjs"))};
${readFileSync(join(HERE, "parts.mjs"), "utf8").replace(/^export /gm, "")}
const P = ${JSON.stringify(P)}, WIDTH = ${WIDTH}, HEIGHT = ${HEIGHT};
${readFileSync(join(HERE, "live.js"), "utf8")}
const ASM = ${inline(join(HERE, "assembly.mjs"))};
const P2 = ${JSON.stringify(P2)}, ASSEMBLY = ${JSON.stringify(ASSEMBLY)};
${readFileSync(join(HERE, "assembly-live.js"), "utf8")}`;
const CSS = readFileSync(join(HERE, "trebuchet.css"), "utf8");
const body = `<style>${CSS}</style>` + readFileSync(join(HERE, "intro.html"), "utf8") + k.plateHtml({
  fig: "Fig 1", title: "Counterweight trebuchet", hint: "Click or space to fire", readout: "cocked",
  body: `<div class="iso-stage tr-stage" tabindex="0" role="button" aria-label="Trebuchet. Press Space or Enter to fire. Left and right arrows bend the release finger; up and down arrows change the counterweight.">${svg}</div><span class="tr-sr" role="status" aria-live="polite" data-status></span>`,
}) + readFileSync(join(HERE, "notes.html"), "utf8").replace("<!--assembly-->", fig2);
const ABOUT = "An interactive drawing of a counterweight trebuchet that fires, flies and winds itself back, driven by a physics simulation. Change the release finger and the counterweight, step through the four stages of a throw, and read the speed, energy and range. A second figure assembles the machine part by part. Fine-line isometric technical illustration. Also called a siege engine or catapult explainer.";
// the page stays light whatever the reader's system or the host page asks for
const SCHEME = `<style>html{color-scheme:${THEME}}</style>`;
const page = k.pageHtml({ title: "How a trebuchet works", theme: THEME, body: SCHEME + body, script, width: 720 }).replace("</title>", `</title><meta name="claude:search" content="${ABOUT}">`);
const name = THEME === "dark" ? "dark.html" : "../index.html";
writeFileSync(join(HERE, name), page);
console.log("wrote", name, (page.length / 1024).toFixed(0) + " KB", "scale", k.cameraOf(P).k.toFixed(2));
