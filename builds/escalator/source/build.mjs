// node build.mjs  ->  ../index.html, one page with everything inside it.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as MODEL from "./model.mjs";
import { makeParts } from "./parts.mjs";
import { makeScene } from "./scene.mjs";
import { CLOSE, figureOne, figureTwo, views } from "./figures.mjs";

const HERE = dirname(fileURLToPath(import.meta.url)), KIT = join(HERE, "..", "..", "..", "anatomy", "kit"), read = (f) => readFileSync(join(HERE, f), "utf8").replace(/\r/g, "");
const load = (f) => import(pathToFileURL(f).href);
const k = await load(join(KIT, "iso-kit.mjs")), G = await load(join(KIT, "lathe.mjs"));
const VIEW = views(k, MODEL), T = makeParts(k, G, VIEW.P1, MODEL), C = makeScene(k, G, VIEW.P1, MODEL, T), T2 = makeParts(k, G, VIEW.P2, MODEL);

const fig1 = k.figureSvg({
  width: VIEW.W1, height: VIEW.H1,
  label: "A short escalator seen from the side and a little above, with its near side panels taken off. Steps ride up a slope, lie flat at the top and bottom, turn over round a toothed wheel at each end and travel back underneath upside down. A motor and gearbox sit inside the loop near the top. Wooden figures stand on the steps.",
  body: figureOne(MODEL, T, C),
});
const fig2 = k.figureSvg({
  width: VIEW.W2, height: VIEW.H2,
  label: "A close-up of the lower end of the slope from the side. Each step has a black wheel near the top at the back and a white wheel lower down at the front. The two wheels run on separate tracks. On the left the tracks are far apart and the steps lie flat. On the right the tracks run close together and each step stands above the one before it.",
  body: figureTwo(k, MODEL, T2),
});
const stage = (cls, svg, label) => `<div class="iso-stage ${cls}" tabindex="0" role="button" aria-label="${label}">${svg}</div>`;
const plate1 = k.plateHtml({ fig: "Fig 1", title: "Escalator", hint: "Click or space to stop", readout: "", body: stage("es-stage", fig1, "Escalator. Press Space to stop or start. Up and down arrows change direction, left and right arrows change the number of riders, and P takes the side panels off or puts them on.") });
const plate2 = k.plateHtml({ fig: "Fig 2", title: "Two tracks", hint: "Same steps, close up", readout: "", body: stage("ec-stage", fig2, "Close-up of the two tracks. Press Space to stop or start the escalator. Up and down arrows change direction.") });

const inline = (src) => { const code = src.replace(/\r/g, ""), names = [...code.matchAll(/^export (?:const|function) (\w+)/gm)].map((m) => m[1]); return `(() => {${code.replace(/^import .*$/gm, "").replace(/^export /gm, "")}\nreturn { ${names.join(", ")} };})()`; };
const kit = (f) => inline(readFileSync(join(KIT, f), "utf8"));
const script = `const k = ${kit("iso-kit.mjs")};
const { cameraOf, iso, pathOf } = k;
const G = ${kit("lathe.mjs")};
const MODEL = ${inline(read("model.mjs"))};
const { makeParts } = ${inline(read("parts.mjs"))};
const VIEW = ${JSON.stringify({ P1: VIEW.P1, P2: VIEW.P2 })}, CLOSE = ${JSON.stringify(CLOSE)};
${read("live.js")}`;
const ABOUT = "An interactive drawing of an escalator with its side panels off. The steps ride up, fold flat at the landings, turn over round a sprocket and travel back underneath upside down. Run it up or down, stop it, add riders and watch the motor's load change, and put the panels back on. A second figure magnifies the two tracks that make the steps rise and fold. Fine-line isometric technical illustration, also called a moving staircase explainer.";
const html = read("page.html").replace("<!--fig1-->", () => plate1).replace("<!--fig2-->", () => plate2);
const page = k.pageHtml({ title: "How an escalator works", theme: "light", body: `<style>html{color-scheme:light}${read("page.css")}</style>${html}`, script, width: 720 }).replace("</title>", `</title><meta name="claude:search" content="${ABOUT}">`);
writeFileSync(join(HERE, "..", "index.html"), page);
console.log("wrote index.html", (page.length / 1024).toFixed(0) + " KB");
