import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as M from "./model.mjs";
import { makeLock } from "./parts.mjs";
import { makeFrame, BASE, FLOOR } from "./frame.mjs";
import { makeScene, makeSlice, SLICE } from "./scene.mjs";

const HERE = dirname(fileURLToPath(import.meta.url)), KIT = join(HERE, "..", "..", "..", "anatomy", "kit");
const load = (f) => import(pathToFileURL(f).href);
const k = await load(join(KIT, "iso-kit.mjs")), G = await load(join(KIT, "lathe.mjs"));

// ================================================================== Fig 1
const W1 = 640, H1 = 496, CAM1 = { azimuth: 61, elevation: 35 };
const P1 = k.fitProjection([...k.boxCorners(BASE, FLOOR - 6, FLOOR), [-36, 15, 21], [62.6, 0, 0], [0, 0, 25.5], [-34.7, -15, 13.6]], W1, H1, { pad: 8, ...CAM1 });
const T1 = makeLock(k, G, P1, M, "lk"), F1 = makeFrame(k, G, P1, T1, M), S1 = makeScene(T1, F1, M);
const START = { name: "right", out: M.OUT, deg: 0, way: { right: 0, wrong: 1 } };
const fig1 = k.figureSvg({ width: W1, height: H1, body: S1.whole(START),
  label: "A pin tumbler lock on a bench plate, cut open along its length. Five stacks of pins stand above the keyway, each a brass key pin, a steel driver pin and a spring. A brass key waits at the front. At the back, a crank on the plug slides a square bolt through a strike plate. A second key stands in a rack." });

// ================================================================== Fig 2
const W2 = 640, H2 = 450, CAM2 = { azimuth: 52, elevation: 33 }, FOOT = SLICE.foot;
const turn2 = (CAM2.azimuth * Math.PI) / 180, side = (i) => [(i - 1) * SLICE.pitch * Math.sin(turn2), -(i - 1) * SLICE.pitch * Math.cos(turn2)];
const reach = [0, 1, 2].flatMap((i) => { const [dx, dy] = side(i); return [...k.boxCorners({ ...FOOT, x: FOOT.x + dx, y: FOOT.y + dy }, -17.5, -14.5), [dx, dy, 25]]; });
const base2 = k.fitProjection(reach, W2, H2, { pad: 14, ...CAM2 });
const PS = [0, 1, 2].map((i) => ({ ...base2, origin: k.iso([...side(i), 0], base2) }));
const slices = PS.map((P, i) => { const T = makeLock(k, G, P, M, `s${i}`), F = makeFrame(k, G, P, T, M); return makeSlice(T, F, M, SLICE.codes[i], SLICE.names[i], k); });
const fig2 = k.figureSvg({ width: W2, height: H2, body: slices.map((s, i) => `<g data-slice="${i}">${s.whole(0)}</g>`).join(""),
  label: "Three identical slices through the lock, each with one pin stack resting on a different key. On the left the cut is too deep, so the driver pin drops into the plug. In the middle the split between the pins sits level with the top of the plug. On the right the cut is too shallow, so the key pin sticks up into the shell." });

// ================================================================== page
const namesOf = (file) => [...new Set([...readFileSync(file, "utf8").matchAll(/^export (?:const|function) (\w+)(.*)$/gm)].flatMap(([, first, rest]) => [first, ...[...rest.matchAll(/, ([A-Z]\w*) = /g)].map((m) => m[1])]))].join(", ");
const inline = (file) => `(() => {${readFileSync(file, "utf8").replace(/^import .*$/gm, "").replace(/^export /gm, "")}\nreturn { ${namesOf(file)} };})()`;
const script = `const k = ${inline(join(KIT, "iso-kit.mjs"))};
const { cameraOf, iso, pathOf } = k;
const G = ${inline(join(KIT, "lathe.mjs"))};
const M = ${inline(join(HERE, "model.mjs"))};
const { makeLock } = ${inline(join(HERE, "parts.mjs"))};
const { makeFrame, HOME, PARK, FLOOR } = ${inline(join(HERE, "frame.mjs"))};
const { makeScene, makeSlice, SLICE } = ${inline(join(HERE, "scene.mjs"))};
const P1 = ${JSON.stringify(P1)}, PS = ${JSON.stringify(PS)};
${readFileSync(join(HERE, "live.js"), "utf8")}`;
const stage = (cls, svg, label) => `<div class="iso-stage ${cls}" tabindex="0" role="button" aria-label="${label}">${svg}</div>`;
const plate1 = k.plateHtml({ fig: "Fig 1", title: "Pin tumbler lock", hint: "Drag the key, click to turn", readout: "0 of 5 pins lined up · locked", body: stage("lk-stage", fig1, "Door lock. Left and right arrows push the key in and out. Press Space to turn it.") });
const plate2 = k.plateHtml({ fig: "Fig 2", title: "One pin, three keys", hint: "Click or space to try all three", readout: "", body: stage("ls-stage", fig2, "Three slices of the lock. Press Space to try turning all three keys.") });
const html = readFileSync(join(HERE, "page.html"), "utf8").replace("<!--fig1-->", plate1).replace("<!--fig2-->", plate2);
const ABOUT = "An interactive drawing of a pin tumbler door lock, cut open so you can see inside. Push the key in and watch five spring-loaded pins ride over its cuts, then turn it to slide the bolt. Swap in the wrong key and the pins that don't line up stop it turning. A second figure compares a cut that is too deep, right and too shallow. Fine-line isometric technical illustration, also called a cylinder lock, deadbolt or lock picking explainer.";
const page = k.pageHtml({ title: "How a door lock works", theme: "light", body: `<style>html{color-scheme:light}${readFileSync(join(HERE, "page.css"), "utf8")}</style>${html}`, script, width: 720 }).replace("</title>", `</title><meta name="claude:search" content="${ABOUT}">`);
writeFileSync(join(HERE, "..", "index.html"), page);
console.log("wrote index.html", (page.length / 1024).toFixed(0) + " KB", "scales", k.cameraOf(P1).k.toFixed(2), k.cameraOf(base2).k.toFixed(2));
