// node build.mjs  ->  index.html, one self-contained page.
import { writeFileSync } from "node:fs";
import esbuild from "esbuild";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../../../anatomy/kit/iso-kit.mjs";
import { glCamera } from "../../../anatomy/kit/gl.mjs";
import { U, L, DEEP, W, H, FANS } from "./scene.mjs";
import { fitKernel, R } from "./kernel.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));

const l = L * U, deep = DEEP * U, FLOOR = -deep, FRAME_H = 7, BASE_H = 11, FOOT_H = 5;
const TOP = FLOOR - FRAME_H, RIM = 5;
const BASE = { x: -l - 14, y: -l - 44, w: 2 * l + 46, d: 2 * l + 76, r: 12 };
const all = [...k.boxCorners(BASE, TOP - BASE_H - FOOT_H, TOP), [-l, -l - 24, 82], [l, -l - 24, 82], [0, 0, 192]];
const P = k.fitProjection(all, W, H, { pad: 10, azimuth: 45, elevation: 35 });
const S = (plan, z, h, o = {}, bevel = 0) => k.solidSvg(k.slabOf(plan, z, h, P, 8, bevel), o);
const C = (x, y, r, z, h, o = {}, bevel = 0) => k.solidSvg(k.cylinder(x, y, r, z, h, P, 32, bevel), o);
const at = (p) => k.iso(p, P);

const back = [];
// Base: feet, plinth, groove, screws, label plate, ruler.
for (const [x, y] of k.corners(BASE, 22)) back.push(C(x, y, 10, TOP - BASE_H - FOOT_H, FOOT_H, { tone: "lo" }));
back.push(S(BASE, TOP - BASE_H, BASE_H, { tone: "mid", halo: true }, 1.4));
back.push(k.lineSvg(k.planOutline(k.insetPlan(BASE, 5), TOP, P), { tone: "faint" }));
for (const [x, y] of k.corners(BASE, 13)) { back.push(k.lineSvg(k.ring(x, y, 2.3, TOP, P, 20), { tone: "lo" })); back.push(k.dotsSvg([at([x, y, TOP])], { size: 0.5, tone: "mid" })); }
const plate = { x: l - 62, y: l + 13.5, w: 52, d: 11, r: 1.6 };
back.push(S(plate, TOP, 1.2, { tone: "mid" }));
back.push(k.faceTextSvg(k.topMatrix([plate.x + 5, plate.y + 7.6], TOP + 1.2, P), "12 M YACHT", { size: 6, tone: "mid" }));

// Tank: bottom frame with a ruler along both near edges, one tick per metre.
const frame = { x: -l - 6, y: -l - 6, w: 2 * l + 12, d: 2 * l + 12, r: 2.4 };
back.push(S(frame, TOP, FRAME_H, { tone: "mid" }, 1));
back.push(k.lineSvg(k.planOutline(k.insetPlan(frame, 2), FLOOR, P), { tone: "faint" }));
for (const axis of ["x", "y"]) {
  const t = k.sideTicks(-l, l, 10, 5, l + 6, FLOOR - 1, [2.4, 4.4], P, axis);
  back.push(k.lineSvg(t.minor ?? "", { tone: "lo" })); back.push(k.lineSvg(t.major ?? "", { tone: "mid" }));
}
// Far posts and far rim bars.
const post = (x, y) => ({ x: x - 3, y: y - 3, w: 6, d: 6, r: 1 });
const far = [[-l - 3, -l - 3], [l + 3, -l - 3], [-l - 3, l + 3]];
// Fan bank behind the far right edge.
const fy = FANS.y * U, fz = FANS.z * U, fr = FANS.r * U;
const house = { x: -l, y: fy - 11, w: 2 * l, d: 11, r: 2 };
for (const x of [-l + 12, -40, 40, l - 12]) back.push(S({ x: x - 3.4, y: fy - 9, w: 6.8, d: 7, r: 1 }, TOP, fz - fr - 5 - TOP, { tone: "mid" }));
for (const x of [-l + 12, -40, 40, l - 12]) back.push(S({ x: x - 8, y: fy - 12, w: 16, d: 13, r: 2 }, TOP, 2, { tone: "lo" }));
back.push(S(house, fz - fr - 5, 2 * fr + 10, { tone: "hi", halo: true }, 1));
const disc = (x, r) => k.sideRing([x, fy + 0.1, fz], r, "y", P, 44);
FANS.xs.forEach((m, i) => {
  const x = m * U;
  back.push(`<path class="sb-bore" d="${disc(x, fr)}"/><path class="sb-blade" data-fan="${i}" d=""/>`);
  for (const r of [0.36, 0.58, 0.8]) back.push(`<path class="iso-line sb-guard" d="${disc(x, fr * r)}"/>`);
  for (const a of [45, 135, 225, 315]) { const c = Math.cos((a * Math.PI) / 180), n = Math.sin((a * Math.PI) / 180); back.push(k.lineSvg(k.segment([x + c * 3, fy + 0.1, fz + n * 3], [x + c * fr, fy + 0.1, fz + n * fr], P), { tone: "lo" })); }
  back.push(`<path class="sb-hub" d="${disc(x, 3.1)}"/><path class="iso-line sb-ring" d="${disc(x, fr)}"/>`);
  if (i) for (const z of [fz - fr - 1.6, fz + fr + 1.6]) back.push(k.dotsSvg([at([x - 20, fy, z])], { size: 0.6, tone: "mid" }));
});
for (const [x, y] of far) back.push(S(post(x, y), FLOOR, deep + RIM, { tone: "mid" }));
const bar = (plan) => S(plan, RIM, 3, { tone: "mid" });
back.push(bar({ x: -l - 6, y: -l - 6, w: 2 * l + 12, d: 5, r: 0.6 }), bar({ x: -l - 6, y: -l - 6, w: 5, d: 2 * l + 12, r: 0.6 }));

// Near post and near rim bars sit over the water.
const front = [S(post(l + 3, l + 3), FLOOR, deep + RIM, { tone: "mid" }), bar({ x: -l - 6, y: l + 1, w: 2 * l + 12, d: 5, r: 0.6 }), bar({ x: l + 1, y: -l - 6, w: 5, d: 2 * l + 12, r: 0.6 })];
for (const [x, y] of [[l + 3.5, l + 3.5], [-l - 3.5, l + 3.5], [l + 3.5, -l - 3.5]]) front.push(k.dotsSvg([at([x, y, RIM + 3])], { size: 0.6, tone: "hi" }));
const arrows = ["keel", "sail", "drive"].map((n) => `<g data-arrow="${n}" class="sb-arrow sb-${n}" style="opacity:0"><path class="sb-arrow-halo"/><path class="sb-arrow-fill"/></g>`);

const svg = (cls, body, label) => `<svg class="iso-svg ${cls}" viewBox="0 0 ${W} ${H}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${body.join("")}</svg>`;
const label = "A 12 metre sailing yacht in a glass-sided block of sea, with a bank of fans along the far right edge blowing wind across it. Its keel and rudders show through the water.";
const stage = `<div class="sb-stage" tabindex="0" role="application" aria-label="Sailing yacht. Click the water to steer towards that point, or use the left and right arrow keys.">${svg("sb-back", back, label)}<canvas class="sb-sea" aria-hidden="true"></canvas>${svg("sb-front", [...front, ...arrows])}<p class="sb-flat">This drawing needs WebGL 2, which this browser has turned off.</p></div>`;
const plateHtml = k.plateHtml({ fig: "Fig 1", title: "How a yacht sails", hint: "Click the water to steer · ← →", readout: "", body: stage });

const css = `
.iso-page{margin:28px auto 64px!important}
.iso-plate{overflow:hidden;padding-top:30px!important;padding-bottom:44px!important}
.sb-stage{position:relative;cursor:crosshair;user-select:none;-webkit-user-select:none;touch-action:pan-y;-webkit-tap-highlight-color:transparent}
.sb-stage:focus-visible{outline:1px solid var(--anatomy-muted);outline-offset:4px}
.sb-stage>svg{display:block;width:100%;height:auto}
.sb-stage>.sb-sea,.sb-stage>.sb-front{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.sb-flat{display:none}.sb-stage[data-flat] .sb-flat{display:block;position:absolute;inset:45% 10% auto;text-align:center}
.sb-bore{fill:var(--anatomy-shade-0)}.iso[data-theme=light] .sb-bore{fill:#cfcfcb}
.sb-blade{fill:var(--anatomy-hi);opacity:.5}.iso[data-theme=light] .sb-blade{fill:#fff;stroke:#77777a;stroke-width:.5;opacity:1}
.sb-hub{fill:var(--anatomy-top);stroke:var(--anatomy-hi);stroke-width:.7}.sb-guard{stroke:var(--anatomy-mid);fill:none}.sb-ring{stroke:var(--anatomy-hi);fill:none}
.sb-sail{--c:var(--anatomy-strong)}.sb-keel{--c:var(--anatomy-card)}.sb-drive{--c:#666}
.iso[data-theme=light] .sb-drive{--c:#a3a3a1}
.sb-arrow-halo{fill:none;stroke:var(--anatomy-card);stroke-width:4.4;stroke-linejoin:round;opacity:.85}
.sb-arrow-fill{fill:var(--c);stroke:var(--anatomy-strong);stroke-width:1.3;stroke-linejoin:round}
.sb-stage[data-flat] .sb-arrow{display:none}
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
.sb-tell{display:grid;grid-template-columns:minmax(0,1fr) 220px;gap:32px;align-items:start}
.sb-tell h1{font-size:22px;line-height:1.25;font-weight:600;color:var(--anatomy-strong);margin:0 0 8px}
.sb-tell p{margin:0;font-size:16px;line-height:1.55;max-width:60ch}
.sb-words{min-height:176px}
.sb-keys{display:flex;flex-wrap:wrap;gap:6px 20px;font-size:14px}
.sb-keys span{display:inline-flex;align-items:center;gap:8px}.sb-keys svg{width:22px;height:12px}
.sb-stats{display:flex;flex-wrap:wrap;gap:12px 32px;margin:0}
.sb-stats div{display:flex;flex-direction:column-reverse}.sb-stats dt{font-size:13px}.sb-stats dd{margin:0;font-size:24px;line-height:1.2;color:var(--anatomy-strong);font-variant-numeric:tabular-nums}
.sb-chart{margin:0}.sb-chart svg{display:block;width:100%;background:var(--anatomy-card);border-radius:8px}.sb-chart figcaption{font-size:13px;margin-top:6px}
.sb-chart .t{fill:none;stroke:var(--anatomy-strong);stroke-width:1.5;stroke-linejoin:round}.sb-chart .w{fill:none;stroke:var(--anatomy-muted);stroke-width:1.2;stroke-linecap:round;stroke-linejoin:round}
.sb-note{font-size:13px;line-height:1.5;max-width:75ch;margin:0}
@media(max-width:720px){.sb-tell{grid-template-columns:1fr;gap:20px}.sb-words{min-height:0}.iso-page{margin-top:12px!important}.iso-plate{padding:44px 4px 62px!important}.sb-chart{max-width:300px}.sb-stage{width:116%;margin:-3% -8% -2%}}
`;
const arrowGlyph = (x) => `<path class="w" d="M${x} 10V26M${x - 4} 21L${x} 26L${x + 4} 21"/>`;
const panel = `<section class="sb-panel">
<div class="sb-keys" data-legend><span class="sb-sail"><svg viewBox="0 0 22 12" aria-hidden="true"><path class="sb-arrow-fill" d="M1 4H12V1L21 6L12 11V8H1Z"/></svg>Pull of the sails</span><span class="sb-keel"><svg viewBox="0 0 22 12" aria-hidden="true"><path class="sb-arrow-fill" d="M1 4H12V1L21 6L12 11V8H1Z"/></svg>Push of the keel</span><span class="sb-drive"><svg viewBox="0 0 22 12" aria-hidden="true"><path class="sb-arrow-fill" d="M1 4H12V1L21 6L12 11V8H1Z"/></svg>What's left: forward drive</span></div>
<div class="sb-row" role="group" aria-label="Where to sail"><button data-mode="tour">Tour</button><button data-mode="upwind">Upwind</button><button data-mode="reach">Across the wind</button><button data-mode="downwind">Downwind</button><button data-mode="into">Straight into the wind</button></div>
<div class="sb-tell"><div class="sb-words" aria-live="polite"><h1 data-say-head>Sailing upwind</h1><p data-say></p></div>
<figure class="sb-chart"><svg viewBox="0 0 220 168" role="img" aria-label="Chart of the boat's track seen from above, wind from the top"><defs><pattern id="sb-grid" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="10" cy="10" r=".8" fill="var(--anatomy-muted)" opacity=".6"/></pattern></defs><rect width="220" height="168" fill="url(#sb-grid)"/><path class="t" data-track/><path data-here d="M0 -8C3.4 -3 3.4 3 2.6 7H-2.6C-3.4 3 -3.4 -3 0 -8Z" fill="var(--anatomy-strong)"/>${[92, 110, 128].map(arrowGlyph).join("")}</svg><figcaption>Track from above, wind from the top</figcaption></figure></div>
<div class="sb-row"><label class="sb-wind" for="sb-wind">Wind <input id="sb-wind" type="range" min="6" max="20" value="12"><output data-wind>12 knots</output></label><button role="switch" data-keel aria-checked="true">Keel</button><button role="switch" data-forces aria-checked="true">Force arrows</button><button data-play>Pause</button><button data-theme-button>Dark</button></div>
<dl class="sb-stats"><div><dt>knots through the water</dt><dd data-speed>0.0</dd></div><div><dt>off the wind</dt><dd data-angle>42°</dd></div><div><dt data-made-word>knots gained upwind</dt><dd data-made>0.0</dd></div><div><dt>sideways slip</dt><dd data-slip>3°</dd></div></dl>
<p class="sb-note">Speed, heel, slip and the arrows all come from a simplified force model of a 12 m performance yacht. The wave pattern behind the boat is simulated with the way real deep-water waves travel. Everything runs at one and a half times real speed, and the crew trim the sails for you. The hatched wedge on the water marks the directions too close to the wind to sail well.</p>
</section>`;

const bundle = await esbuild.build({ entryPoints: [join(HERE, "live.js")], alias: { anatomy: join(HERE, "..", "..", "..", "anatomy", "kit") }, bundle: true, write: false, format: "esm",  target: "es2021", define: { DATA: JSON.stringify({ P, camera: glCamera(P), reach: R, kernel: fitKernel() }) }, logLevel: "warning" });
const theme = process.argv.includes("--dark") ? "dark" : "light";
let html = k.pageHtml({ title: "How a yacht sails", theme, width: 860, body: plateHtml + panel, script: bundle.outputFiles[0].text });
html = html.replace("</style></head>", () => css + "</style></head>");
html = html.replace("</title>", '</title><meta name="claude:search" content="Interactive isometric sailing simulation. Steer a 12 metre yacht in a glass tank of rippling water and see how it sails upwind, across the wind and downwind, with force arrows for the sails, keel and drive, a wind slider, a keel switch and a track chart.">');
if (theme === "dark") html = html.replace("<button data-theme-button>Dark", "<button data-theme-button>Light");
writeFileSync(join(HERE, theme === "dark" ? "dark.html" : "../index.html"), html);
console.log("built", Math.round(html.length / 1024), "KB", P);
