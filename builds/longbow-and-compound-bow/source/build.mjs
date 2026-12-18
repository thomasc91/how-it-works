// node build.mjs  ->  index.html, one self-contained page. --dark writes dark.html for checking.
import { writeFileSync } from "node:fs";
import esbuild from "esbuild";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../../../anatomy/kit/iso-kit.mjs";
import { glCamera } from "../../../anatomy/kit/gl.mjs";
import { W, H, AZ, EL, U, SPOTS, BASE, RIG, FIELD, VIEW } from "./scene.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const P = { ...RIG, azimuth: AZ, elevation: EL }, F = { origin: FIELD.origin, scale: FIELD.scale, azimuth: AZ, elevation: EL };
const back = [], front = [];
const plan = (b, r) => ({ x: b.x * U, y: b.y * U, w: b.w * U, d: b.d * U, r });

// The bench both stands sit on.
const bench = plan(BASE, 10), BH = 11;
for (const [x, y] of k.corners(bench, 20)) back.push(k.solidSvg(k.cylinder(x, y, 9, -BH - 5, 5, P, 28), { tone: "lo" }));
back.push(k.solidSvg(k.slabOf(bench, -BH, BH, P, 8, 1.4), { tone: "mid", halo: true }), k.lineSvg(k.planOutline(k.insetPlan(bench, 5), 0, P), { tone: "faint" }));
for (const [x, y] of k.corners(bench, 13)) { back.push(k.lineSvg(k.ring(x, y, 2.6, 0, P, 20), { tone: "lo" }), k.dotsSvg([k.iso([x, y, 0], P)], { size: 0.5, tone: "mid" })); }
SPOTS.forEach(([x, y], i) => {
  // A rubber mat where the weights drop, and a name plate in front of each stand.
  const mat = { x: (x - 1.14) * U - 19, y: y * U - 22, w: 74, d: 44, r: 5 };
  back.push(k.solidSvg(k.slabOf(mat, 0, 1.6, P, 8), { tone: "mid" }), k.lineSvg(k.planOutline(k.insetPlan(mat, 4), 1.6, P), { tone: "faint" }));
  const w = i ? 112 : 84, tag = { x: x * U - w / 2 - 4, y: y * U + (i ? 28 : 30), w, d: 17, r: 2 };
  back.push(k.solidSvg(k.slabOf(tag, 0, 1.3, P, 8), { tone: "mid" }), k.faceTextSvg(k.topMatrix([tag.x + w / 2, tag.y + 12], 1.3, P), i ? "COMPOUND BOW" : "LONGBOW", { size: 10.5, tone: "hi", anchor: "middle" }));
});

// The range: a 500 m field in two lanes, with trees for scale.
const wide = FIELD.lane * 2 + FIELD.gap, ground = { x: -16, y: -14, w: FIELD.long + 34, d: wide + 38, r: 8 };
back.push(k.solidSvg(k.slabOf(ground, -9, 9, F, 8, 1), { tone: "mid", halo: true }));
for (let i = 0; i < 13; i++) { // firs, 12 to 18 m tall, behind the far lane
  const x = 24 + i * 38 + ((i * 17) % 13), h = 12 + ((i * 7) % 7), r = 3.4 + (i % 3) * 0.5;
  back.push(k.solidSvg(k.cylinder(x, -7, 0.7, 0, 3, F, 10), { tone: "lo" }));
  for (const q of [0, 1, 2]) { const z = 2.4 + (q * h) / 4, rr = r * (1 - q * 0.24), n = 18, rim = Array.from({ length: n + 1 }, (_, j) => k.iso([x + Math.cos((j / n) * 2 * Math.PI) * rr, -7 + Math.sin((j / n) * 2 * Math.PI) * rr, z], F)), tip = k.iso([x, -7, z + h * 0.46], F);
    const xs = rim.map((p) => p[0]), a = rim[xs.indexOf(Math.min(...xs))], b = rim[xs.indexOf(Math.max(...xs))], low = rim.filter((p) => p[1] >= Math.min(a[1], b[1]) - 0.01).sort((p, s) => p[0] - s[0]);
    back.push(`<path class="iso-fill" d="${k.pathOf([tip, ...low], true)}"/><path class="iso-shade" data-shade="${1 + (q % 2)}" d="${k.pathOf([tip, ...low.slice(Math.floor(low.length / 2))], true)}"/><path class="iso-line" data-tone="mid" d="${k.pathOf([tip, ...low], true)}"/>`); }
}
for (const [i, y] of [0, FIELD.lane + FIELD.gap].entries()) {
  const lane = { x: 0, y, w: FIELD.long, d: FIELD.lane, r: 0 };
  back.push(`<path class="iso-fill" d="${k.planOutline(lane, 0, F)}"/>`, k.lineSvg(k.planOutline(lane, 0, F), { tone: "mid" }));
  for (let x = 100; x < FIELD.long; x += 100) back.push(k.lineSvg(k.lineOnTop([x, y], [x, y + FIELD.lane], 0, F), { tone: "faint" }));
  const t = k.topTicks(0, FIELD.long, 10, 5, y, 0, [3, 6], F); back.push(k.lineSvg(t.minor, { tone: "lo" }), k.lineSvg(t.major, { tone: "mid" }));
  back.push(k.faceTextSvg(k.topMatrix([9, y + FIELD.lane - 9], 0, F), i ? "COMPOUND BOW" : "LONGBOW", { size: 11, tone: "mid" }));
}
for (let x = 0; x <= FIELD.long; x += 100) back.push(k.faceTextSvg(k.topMatrix([x, wide + 16], 0, F), x ? `${x} M` : "0", { size: 11, tone: "hi", anchor: "middle" }));

const flag = `<path d="M0 0V-24" fill="none"/><path class="f" d="M0 -24L15 -19.5L0 -15Z"/>`;
const lane = (b) => `<g data-lane="${b}" class="l-${b}"><path class="sb-shade" data-shade/><path class="sb-trail" data-trail/>${[0, 1, 2, 3].map(() => `<g class="sb-peg" data-peg style="opacity:0">${flag}<text class="big" x="19" y="-13"></text></g>`).join("")}<path class="sb-dart" data-dart style="opacity:0" d="M9 0L0 -3.4L1.6 -0.9H-13L-17 -3.6V3.6L-13 0.9H1.6L0 3.4Z"/></g>`;
front.push(lane("longbow"), lane("compound"), ...["longbow", "compound"].map((b) => `<g data-tag="${b}" style="opacity:0"><text class="big" text-anchor="end"></text></g>`));

const svg = (cls, body, label) => `<svg class="iso-svg ${cls}" viewBox="0 0 ${W} ${H}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${body.join("")}</svg>`;
const pc = (v, of) => `${((v / of) * 100).toFixed(3)}%`;
const canvas = `<canvas class="sb-sea" aria-hidden="true" style="left:${pc(VIEW[0], W)};top:${pc(VIEW[1], H)};width:${pc(VIEW[2], W)};height:${pc(VIEW[3], H)}"></canvas>`;
const label = "An English longbow and a modern compound bow on matching test stands. Hanging weights hold each string back. Below them a 500 metre field shows how far each arrow flies.";
const chart = `<figure class="sb-chart"><figcaption>Pull needed (kg) as the string comes back</figcaption><svg viewBox="0 0 310 232" role="img" aria-label="Chart of pull against draw distance. The longbow rises steadily. The compound bow rises early, stays level, then drops at full draw.">${Array.from({ length: 6 }, () => `<g data-ytick><path class="gr" d="M46 0H300"/><text x="38" y="4" text-anchor="end"></text></g>`).join("")}<path class="ax" d="M46 196H300"/>${[0, 20, 40, 60].map((c) => `<text x="${(46 + (c / 62) * 250).toFixed(1)}" y="212" text-anchor="middle">${c}</text>`).join("")}<text x="173" y="229" text-anchor="middle">Centimetres pulled back</text>${["longbow", "compound"].map((b) => `<path class="c-${b}" data-curve="${b}"/>`).join("")}${["longbow", "compound"].map((b) => `<circle class="d-${b}" data-dot="${b}" r="5"/>`).join("")}<text class="n" data-cname="longbow" text-anchor="end">Longbow</text><text class="n" data-cname="compound">Compound</text></svg></figure>`;
const row = (name, key) => `<tr><th scope="row">${name}</th><td data-${key}="longbow"></td><td data-${key}="compound"></td></tr>`;
const table = `<table class="sb-table"><thead><tr><td></td><th scope="col">Longbow</th><th scope="col">Compound</th></tr></thead><tbody>${row("Heaviest pull", "peak")}${row("Held at full draw", "hold")}${row("Energy stored", "energy")}${row("Reaches the arrow", "share")}${row("Arrow weight", "arrow")}${row("Arrow speed", "speed")}${row("Distance", "range")}</tbody></table>`;
const stage = `<div class="sb-figure"><div class="sb-stage" tabindex="0" role="button" aria-label="Draw and fire both bows">${svg("sb-back", back, label)}${canvas}${svg("sb-front", front)}<p class="sb-flat">The bows need WebGL 2, which this browser has turned off.</p></div><div class="sb-side">${chart}${table}</div></div>`;
const plateHtml = k.plateHtml({ fig: "Fig 1", title: "Longbow and compound bow", hint: "Click to draw and fire both", readout: "", body: stage });

const css = `
.iso-page{margin:28px auto 64px!important}
.iso-plate{overflow:hidden;padding-top:30px!important;padding-bottom:44px!important}
.sb-stage{position:relative;cursor:pointer;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
.sb-stage:focus-visible{outline:1px solid var(--anatomy-muted);outline-offset:4px}
.sb-stage>svg{display:block;width:100%;height:auto}
.sb-figure{position:relative;container-type:inline-size}
.sb-stage>.sb-sea,.sb-stage>.sb-front{position:absolute;pointer-events:none}.sb-stage>.sb-front{inset:0;width:100%;height:100%}
.sb-flat{display:none}.sb-stage[data-flat] .sb-flat{display:block;position:absolute;inset:45% 10% auto;text-align:center}
.sb-panel{margin-top:16px;display:grid;gap:20px}
.sb-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.sb-panel button{font:inherit;color:var(--anatomy-strong);background:var(--anatomy-card);border:1px solid color-mix(in srgb,var(--anatomy-muted) 45%,transparent);border-radius:8px;padding:8px 14px;min-height:40px;cursor:pointer}
.sb-panel button:hover{border-color:var(--anatomy-muted)}
.sb-panel button:focus-visible,.sb-panel input:focus-visible{outline:2px solid var(--anatomy-strong);outline-offset:2px}
.sb-panel [aria-pressed=true]{background:var(--anatomy-strong);color:var(--anatomy-page);border-color:var(--anatomy-strong)}
.sb-panel [role=switch]{display:inline-flex;gap:10px;align-items:center}
.sb-panel [role=switch]::before{content:"";width:28px;height:16px;border-radius:9px;background:radial-gradient(circle at 8px 8px,var(--anatomy-card) 5.5px,transparent 6px),color-mix(in srgb,var(--anatomy-muted) 70%,transparent)}
.sb-panel [role=switch][aria-checked=true]::before{background:radial-gradient(circle at 20px 8px,var(--anatomy-card) 5.5px,transparent 6px),var(--anatomy-strong)}
.sb-wind{display:inline-flex;align-items:center;gap:10px;color:var(--anatomy-strong);margin-right:8px}
.sb-wind input{width:130px;accent-color:var(--anatomy-strong)}.sb-wind output{min-width:68px;font-variant-numeric:tabular-nums}
.sb-tell h1{font-size:22px;line-height:1.25;font-weight:600;color:var(--anatomy-strong);margin:0 0 8px}
.sb-tell p{margin:0;font-size:16px;line-height:1.55;max-width:72ch}
.sb-words{min-height:136px}
.sb-chart{margin:0}.sb-chart svg{display:block;width:100%}.sb-chart figcaption{font-size:13px;line-height:1.4;margin-bottom:4px}
.sb-table{border-collapse:collapse;font-size:14px;line-height:1.3;font-variant-numeric:tabular-nums}
.sb-table th,.sb-table td{padding:6px 0 6px 18px;text-align:right;white-space:nowrap}.sb-table th[scope=row],.sb-table td:empty:first-child{padding-left:0;text-align:left;font-weight:400}
.sb-table thead th{font-weight:600;color:var(--anatomy-strong)}.sb-table tbody td{color:var(--anatomy-strong);font-size:16px}.sb-table tbody tr{border-top:1px solid color-mix(in srgb,var(--anatomy-muted) 30%,transparent)}
@container(min-width:900px){.sb-chart{position:absolute;right:0;top:14px;width:26.5%}.sb-table{position:absolute;right:0;top:37%;width:26.5%;min-width:282px}}
@container(min-width:900px){.sb-side{display:contents}}
@container(max-width:899px){.sb-stage{width:120%!important}.sb-side{display:flex;flex-wrap:wrap;gap:16px 40px;align-items:end;justify-content:space-between;margin:12px 0}.sb-chart{flex:1 1 280px;max-width:440px}}
.sb-chart text{font:12px ui-sans-serif,system-ui,"Segoe UI",sans-serif;fill:var(--anatomy-text)}.sb-chart .n{font-weight:600;fill:var(--anatomy-strong);paint-order:stroke;stroke:var(--anatomy-card);stroke-width:4px;stroke-linejoin:round}
.sb-chart .ax{fill:none;stroke:var(--anatomy-muted);stroke-width:1}.sb-chart .gr{stroke:color-mix(in srgb,var(--anatomy-muted) 28%,transparent);stroke-width:1}
.c-longbow,.c-compound{fill:none;stroke:var(--anatomy-strong);stroke-width:2;stroke-linejoin:round}.c-longbow{stroke-dasharray:5 3}
.d-longbow{fill:var(--anatomy-card);stroke:var(--anatomy-strong);stroke-width:2}.d-compound{fill:var(--anatomy-strong);stroke:var(--anatomy-card);stroke-width:1.5}
.sb-trail{fill:none;stroke:var(--anatomy-strong);stroke-width:1.5}.l-longbow .sb-trail{stroke-dasharray:6 4}.sb-shade{fill:none;stroke:var(--anatomy-muted);stroke-width:1.6;opacity:.45}
.sb-dart{fill:var(--anatomy-strong);stroke:var(--anatomy-card);stroke-width:1}
.sb-peg path{stroke:var(--anatomy-strong);stroke-width:1.4;stroke-linejoin:round}.l-longbow .sb-peg .f{fill:var(--anatomy-card)}.l-compound .sb-peg .f{fill:var(--anatomy-strong)}
.sb-front text.big{font:600 17px ui-sans-serif,system-ui,"Segoe UI",sans-serif;fill:var(--anatomy-strong);paint-order:stroke;stroke:var(--anatomy-card);stroke-width:5px;stroke-linejoin:round}
@container(max-width:520px){.sb-front text.big{font-size:29px;stroke-width:8px}}
.sb-panel .go{background:var(--anatomy-strong);color:var(--anatomy-page);border-color:var(--anatomy-strong);font-weight:600}
.sb-sliders{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:12px 32px}.sb-sliders label{display:grid;grid-template-columns:1fr auto;gap:2px 12px;color:var(--anatomy-strong)}.sb-sliders input{grid-column:1/-1;width:100%;min-height:28px;accent-color:var(--anatomy-strong)}.sb-sliders output{font-variant-numeric:tabular-nums}
.sb-note{font-size:13px;line-height:1.5;max-width:90ch;margin:0}
@media(max-width:720px){.sb-words{min-height:0}.iso-page{margin-top:12px!important}.iso-plate{padding:44px 14px 62px!important}.sb-stage{width:calc(100% + 28px);margin:0 -14px}}
`;
const panel = `<section class="sb-panel">
<div class="sb-row"><button class="go" data-fire="both">Draw and fire both</button><button data-fire="longbow">Longbow only</button><button data-fire="compound">Compound only</button><button role="switch" data-same aria-checked="false">Same arrow in both</button><button data-theme-button>Dark</button></div>
<div class="sb-tell"><div class="sb-words" aria-live="polite"><h1 data-say-head>Ready to shoot</h1><p data-say></p></div></div>
<div class="sb-sliders"><label>Pull both strings by hand<output></output><input id="sb-pull" type="range" min="0" max="100" value="0"></label><label>Longbow draw weight<output data-lbs="longbow"></output><input id="sb-longbow" type="range" min="50" max="150" step="5" value="100"></label><label>Compound bow draw weight<output data-lbs="compound"></output><input id="sb-compound" type="range" min="40" max="70" step="5" value="60"></label><label>Aim upwards<output data-angle></output><input id="sb-angle" type="range" min="5" max="45" value="42"></label></div>
<p class="sb-note">The longbow is an English war bow of 100 lb, the light end of the 100 to 185 lb estimated for bows found on the Mary Rose. Its flight model is tuned to three measured shots with heavier replicas, and lands within about 15% of each. The compound bow's arrow speed matches published tests of 60 lb hunting bows. Its distance is worked out from wind tunnel drag figures, because I found no measured one. The bows and the field are drawn at different scales, and each plate weighs 5 kg.</p>
</section>`;

const bundle = await esbuild.build({ entryPoints: [join(HERE, "live.js")], alias: { anatomy: join(HERE, "..", "..", "..", "anatomy", "kit") }, bundle: true, write: false, format: "esm", target: "es2021", define: { DATA: JSON.stringify({ P, F, camera: glCamera(P) }) }, logLevel: "warning" });
const theme = process.argv.includes("--dark") ? "dark" : "light";
let html = k.pageHtml({ title: "Longbow and compound bow", theme, width: 1200, body: plateHtml + panel, script: bundle.outputFiles[0].text });
html = html.replace("</style></head>", () => css + "</style></head>").replace("</title>", '</title><meta name="claude:search" content="Interactive isometric comparison of an English longbow and a modern compound bow on test stands. Draw and fire both, watch hanging weights show the pull at each point, and see how far each arrow flies along a 500 metre range. Sliders change draw weight and aim.">');
if (theme === "dark") html = html.replace("<button data-theme-button>Dark", "<button data-theme-button>Light");
writeFileSync(join(HERE, theme === "dark" ? "dark.html" : "../index.html"), html);
console.log("built", Math.round(html.length / 1024), "KB");
