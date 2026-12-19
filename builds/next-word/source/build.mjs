// node build.mjs  ->  ../index.html, one self-contained page.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { makeParts, PLATE, WHEEL, TOWER } from "./parts.mjs";

const HERE = dirname(fileURLToPath(import.meta.url)), KIT = join(HERE, "..", "..", "..", "anatomy", "kit"), load = (f) => import(pathToFileURL(join(KIT, f)).href);
const k = await load("iso-kit.mjs"), G = await load("lathe.mjs");
const WIDTH = 760, HEIGHT = 486;
const P = k.fitProjection([...k.boxCorners(PLATE, -15, 0), [WHEEL.x, 0, WHEEL.z + WHEEL.rim + 4], [TOWER.x + TOWER.w, 0, TOWER.h + 16]], WIDTH, HEIGHT, { pad: 14, azimuth: 70, elevation: 24 });
const T = makeParts(k, G, P), g = (n, s = "") => `<g data-${n}>${s}</g>`;
const svg = k.figureSvg({
  width: WIDTH, height: HEIGHT,
  label: "A machine that writes a sentence one word at a time. Word tiles stand on a rail at the front. Behind them is a tall wheel of chance cut into slices, one for each word that could come next, and likelier words have bigger slices. On the left, a row of rods shows each word's score. On the right, a tower holds a temperature knob, a pointer that the wheel's pegs knock against, and a slot where the winning word slides out onto the rail.",
  body: [T.base(), g("rods"), T.stand(), T.wheelBody(), `<g transform="${T.faceAt}"><g data-slices></g></g>`, g("pegs"), T.hub(), T.bracket(), g("flap"), T.railBack(), T.barBack(), g("tiles"), T.railFront(), g("reader", T.reader()), T.tower(), g("knob")],
});
const namesOf = (f) => [...readFileSync(f, "utf8").matchAll(/^export (const|function) (.*)$/gm)].flatMap(([, kind, rest]) => (kind === "function" || /=>|\{/.test(rest) ? [rest.match(/^\w+/)[0]] : [...rest.replace(/\/\/.*$/, "").matchAll(/(?:^|, )([A-Za-z]\w*) = /g)].map((x) => x[1])));
const inline = (f) => `(() => {${readFileSync(f, "utf8").replace(/^import .*$/gm, "").replace(/^export /gm, "")}\nreturn { ${namesOf(f).join(", ")} };})()`;
const script = `const k = ${inline(join(KIT, "iso-kit.mjs"))};
const { cameraOf, iso, pathOf } = k;
const G = ${inline(join(KIT, "lathe.mjs"))};
const MODEL = ${inline(join(HERE, "model.mjs"))};
const { TEXT, GAP, RAIL, tileWidth } = ${inline(join(HERE, "size.mjs"))};
const PARTS = ${inline(join(HERE, "parts.mjs"))};
const P = ${JSON.stringify(P)};
${readFileSync(join(HERE, "live.js"), "utf8")}`;
const plate = k.plateHtml({ fig: "Fig 1", title: "Next word machine", hint: "Click or space for the next word", readout: "ready", body: `<div class="iso-stage nw-stage" tabindex="0" role="button" aria-label="Next word machine. Press Space to spin the wheel for the next word. Left and right arrows change the temperature.">${svg}</div>` });
const html = readFileSync(join(HERE, "page.html"), "utf8").replace("<!--fig-->", () => plate);
const ABOUT = "An interactive drawing of how an AI chatbot picks its next word. A machine rereads the sentence, scores each word that could come next, turns the scores into slices on a wheel of chance, spins it and adds the winner. A temperature knob makes the choice safer or stranger.";
const page = k.pageHtml({ title: "How AI picks its next word", theme: "light", body: `<style>html{color-scheme:light}${readFileSync(join(HERE, "page.css"), "utf8")}</style>${html}`, script, width: 760 }).replace("</title>", `</title><meta name="claude:search" content="${ABOUT}">`);
writeFileSync(join(HERE, "..", "index.html"), page);
console.log("wrote index.html", Math.round(page.length / 1024), "KB, scale", k.cameraOf(P).k.toFixed(2));
