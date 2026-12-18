// node build.mjs  ->  index.html, one self-contained page.
import { writeFileSync } from "node:fs";
import esbuild from "esbuild";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../../../anatomy/kit/iso-kit.mjs";
import { glCamera } from "../../../anatomy/kit/gl.mjs";
import { U, L, DEEP, W, H, FANS, TANKS } from "./scene.mjs";
import { fitKernel, R } from "./kernel.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));

const l = L * U, deep = DEEP * U, FLOOR = -deep, FRAME_H = 7, BASE_H = 11, FOOT_H = 5;
const TOP = FLOOR - FRAME_H, RIM = 5, [T0, T1] = TANKS.map((t) => t * U);
const BASE = { x: T0 - l - 14, y: -l - 44, w: T1 - T0 + 2 * l + 28, d: 2 * l + 76, r: 12 };
const fy = FANS.y * U, fz = FANS.z * U, fr = FANS.r * U, f0 = FANS.xs[0] * U - fr - 7, f1 = FANS.xs.at(-1) * U + fr + 7;
const all = [...k.boxCorners(BASE, TOP - BASE_H - FOOT_H, TOP), [f0, fy - 11, fz + fr + 5], [f1, fy - 11, fz + fr + 5], [T0, 0, 192]];
const P = k.fitProjection(all, W, H, { pad: 12, azimuth: 45, elevation: 35 });
const S = (plan, z, h, o = {}, bevel = 0) => k.solidSvg(k.slabOf(plan, z, h, P, 8, bevel), o);
const C = (x, y, r, z, h, o = {}, bevel = 0) => k.solidSvg(k.cylinder(x, y, r, z, h, P, 32, bevel), o);
const at = (p) => k.iso(p, P);
// Each canvas covers only its own tank, so neither one wastes pixels on the other.
const views = [T0, T1].map((t) => {
  const pts = [[t - l, l, 0], [t + l, -l, 0], [t - l, -l, 140], [t, 0, 205], [t + l, l, FLOOR]].map(at), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x = Math.floor(Math.min(...xs) - 12), y = Math.floor(Math.min(...ys) - 6);
  return [x, y, Math.ceil(Math.max(...xs) + 12) - x, Math.ceil(Math.max(...ys) + 8) - y];
});

const back = [], mid = [], front = [];
for (const [x, y] of k.corners(BASE, 22)) back.push(C(x, y, 10, TOP - BASE_H - FOOT_H, FOOT_H, { tone: "lo" }));
back.push(S(BASE, TOP - BASE_H, BASE_H, { tone: "mid", halo: true }, 1.4));
back.push(k.lineSvg(k.planOutline(k.insetPlan(BASE, 5), TOP, P), { tone: "faint" }));
for (const [x, y] of k.corners(BASE, 13)) { back.push(k.lineSvg(k.ring(x, y, 2.3, TOP, P, 20), { tone: "lo" })); back.push(k.dotsSvg([at([x, y, TOP])], { size: 0.5, tone: "mid" })); }
for (const [t, name, w] of [[T0, "MODERN YACHT  12 M", 118], [T1, "VIKING LONGSHIP  17 M", 134]]) {
  const plate = { x: t - w / 2, y: l + 11, w, d: 15, r: 1.8 };
  back.push(S(plate, TOP, 1.2, { tone: "mid" }));
  back.push(k.faceTextSvg(k.topMatrix([t, plate.y + 10.6], TOP + 1.2, P), name, { size: 8.6, tone: "hi", anchor: "middle" }));
}
// One bank of fans blows along the whole far side, so both ships get the same wind.
const house = { x: f0, y: fy - 11, w: f1 - f0, d: 11, r: 2 }, legs = [0.04, 0.27, 0.5, 0.73, 0.96].map((q) => f0 + (f1 - f0) * q);
for (const x of legs) back.push(S({ x: x - 8, y: fy - 12, w: 16, d: 13, r: 2 }, TOP, 2, { tone: "lo" }), S({ x: x - 3.4, y: fy - 9, w: 6.8, d: 7, r: 1 }, TOP + 2, fz - fr - 7 - TOP, { tone: "mid" }));
back.push(S(house, fz - fr - 5, 2 * fr + 10, { tone: "hi", halo: true }, 1));
const disc = (x, r) => k.sideRing([x, fy + 0.1, fz], r, "y", P, 44);
FANS.xs.forEach((m, i) => {
  const x = m * U;
  back.push(`<path class="sb-bore" d="${disc(x, fr)}"/><path class="sb-blade" data-fan="${i}" d=""/>`);
  for (const r of [0.36, 0.58, 0.8]) back.push(`<path class="iso-line sb-guard" d="${disc(x, fr * r)}"/>`);
  for (const a of [45, 135, 225, 315]) { const c = Math.cos((a * Math.PI) / 180), n = Math.sin((a * Math.PI) / 180); back.push(k.lineSvg(k.segment([x + c * 3, fy + 0.1, fz + n * 3], [x + c * fr, fy + 0.1, fz + n * fr], P), { tone: "lo" })); }
  back.push(`<path class="sb-hub" d="${disc(x, 3.1)}"/><path class="iso-line sb-ring" d="${disc(x, fr)}"/>`);
  if (i) for (const z of [fz - fr - 1.6, fz + fr + 1.6]) back.push(k.dotsSvg([at([x - 20.5, fy, z])], { size: 0.6, tone: "mid" }));
});
// Each tank: what stands behind its water, then what stands in front.
const post = (x, y) => S({ x: x - 3, y: y - 3, w: 6, d: 6, r: 1 }, FLOOR, deep + RIM, { tone: "mid" });
const bar = (plan) => S(plan, RIM, 3, { tone: "mid" });
for (const [t, behind, before] of [[T0, back, mid], [T1, mid, front]]) {
  const frame = { x: t - l - 6, y: -l - 6, w: 2 * l + 12, d: 2 * l + 12, r: 2.4 };
  behind.push(S(frame, TOP, FRAME_H, { tone: "mid" }, 1), k.lineSvg(k.planOutline(k.insetPlan(frame, 2), FLOOR, P), { tone: "faint" }));
  for (const [axis, a, b, face] of [["x", t - l, t + l, l + 6], ["y", -l, l, t + l + 6]]) {
    const q = k.sideTicks(a, b, 10, 5, face, FLOOR - 1, [2.4, 4.4], P, axis);
    behind.push(k.lineSvg(q.minor, { tone: "lo" }), k.lineSvg(q.major, { tone: "mid" }));
  }
  behind.push(post(t - l - 3, -l - 3), post(t + l + 3, -l - 3), post(t - l - 3, l + 3));
  behind.push(bar({ x: t - l - 6, y: -l - 6, w: 2 * l + 12, d: 5, r: 0.6 }), bar({ x: t - l - 6, y: -l - 6, w: 5, d: 2 * l + 12, r: 0.6 }));
  before.push(post(t + l + 3, l + 3), bar({ x: t - l - 6, y: l + 1, w: 2 * l + 12, d: 5, r: 0.6 }), bar({ x: t + l + 1, y: -l - 6, w: 5, d: 2 * l + 12, r: 0.6 }));
  for (const [x, y] of [[t + l + 3.5, l + 3.5], [t - l - 3.5, l + 3.5], [t + l + 3.5, -l - 3.5]]) before.push(k.dotsSvg([at([x, y, RIM + 3])], { size: 0.6, tone: "hi" }));
}
const arrows = ["yacht", "ship"].flatMap((b) => ["keel", "sail", "drive"].map((n) => `<g data-arrow="${b}-${n}" class="sb-arrow sb-${n}" style="opacity:0"><path class="sb-arrow-halo"/><path class="sb-arrow-fill"/></g>`));

const svg = (cls, body, label) => `<svg class="iso-svg ${cls}" viewBox="0 0 ${W} ${H}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${body.join("")}</svg>`;
const pc = (v, of) => `${((v / of) * 100).toFixed(3)}%`;
const sea = ([x, y, w, h]) => `<canvas class="sb-sea" aria-hidden="true" style="left:${pc(x, W)};top:${pc(y, H)};width:${pc(w, W)};height:${pc(h, H)}"></canvas>`;
const label = "Two glass-sided blocks of sea side by side, a 12 metre modern yacht in one and a 17 metre Viking longship with a striped square sail in the other, with one long bank of fans blowing the same wind over both.";
const hull = { yacht: "M0 -8C3.4 -3 3.4 3 2.6 7H-2.6C-3.4 3 -3.4 -3 0 -8Z", ship: "M0 -11C2.8 -5 2.8 5 0 11C-2.8 5 -2.8 -5 0 -11Z" };
const chart = `<figure class="sb-chart"><figcaption>Tracks from above, wind from the top. Dots are 50 m apart.</figcaption><svg viewBox="0 0 300 200" role="img" aria-label="Chart of both tracks from the same starting point, wind from the top"><defs><pattern id="sb-grid" width="60" height="60" patternUnits="userSpaceOnUse"><circle cx="30" cy="30" r="1" fill="var(--anatomy-muted)" opacity=".75"/></pattern></defs><rect width="300" height="200" fill="url(#sb-grid)"/><circle data-start r="3.4" class="s"/>${["yacht", "ship"].map((b) => `<path class="t t-${b}" data-track="${b}"/>`).join("")}${["yacht", "ship"].map((b) => `<path data-here="${b}" class="h-${b}" d="${hull[b]}"/><text data-name="${b}" class="n">${b === "yacht" ? "Yacht" : "Viking ship"}</text>`).join("")}${[138, 150, 162].map((x) => `<path class="w" d="M${x} 7V21M${x - 3.5} 17L${x} 21L${x + 3.5} 17"/>`).join("")}</svg></figure>`;
const row = (name, key, attr = "") => `<tr><th scope="row"${attr}>${name}</th><td data-${key}="yacht"></td><td data-${key}="ship"></td></tr>`;
const table = `<table class="sb-table"><thead><tr><td></td><th scope="col">Yacht</th><th scope="col">Viking ship</th></tr></thead><tbody>${row("Speed", "speed")}${row("Angle to the wind", "angle")}${row("Sideways slip", "slip")}${row("Gained upwind", "gain", " data-gained-word")}</tbody></table>`;
const stage = `<div class="sb-figure"><div class="sb-stage" tabindex="0" role="application" aria-label="Two ships. Click the water to steer them both towards that side, or use the left and right arrow keys.">${svg("sb-back", back, label)}${sea(views[0])}${svg("sb-front", mid)}${sea(views[1])}${svg("sb-front", [...front, ...arrows])}<p class="sb-flat">This drawing needs WebGL 2, which this browser has turned off.</p></div><div class="sb-side">${chart}${table}</div></div>`;
const plateHtml = k.plateHtml({ fig: "Fig 1", title: "Yacht and Viking ship", hint: "Click the water to steer both · ← →", readout: "", body: stage });

const css = `
.iso-page{margin:28px auto 64px!important}
.iso-plate{overflow:hidden;padding-top:30px!important;padding-bottom:44px!important}
.sb-stage{position:relative;cursor:crosshair;user-select:none;-webkit-user-select:none;touch-action:pan-y;-webkit-tap-highlight-color:transparent}
.sb-stage:focus-visible{outline:1px solid var(--anatomy-muted);outline-offset:4px}
.sb-stage>svg{display:block;width:100%;height:auto}
.sb-figure{position:relative;container-type:inline-size}
.sb-stage>.sb-sea,.sb-stage>.sb-front{position:absolute;pointer-events:none}.sb-stage>.sb-front{inset:0;width:100%;height:100%}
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
.sb-tell h1{font-size:22px;line-height:1.25;font-weight:600;color:var(--anatomy-strong);margin:0 0 8px}
.sb-tell p{margin:0;font-size:16px;line-height:1.55;max-width:72ch}
.sb-words{min-height:112px}
.sb-keys{display:flex;flex-wrap:wrap;gap:6px 20px;font-size:14px}
.sb-keys span{display:inline-flex;align-items:center;gap:8px}.sb-keys svg{width:22px;height:12px}
.sb-chart{margin:0}.sb-chart svg{display:block;width:100%}.sb-chart figcaption{font-size:13px;line-height:1.4;margin-bottom:4px}
.sb-chart .t{fill:none;stroke:var(--anatomy-strong);stroke-width:1.7;stroke-linejoin:round}.sb-chart .t-ship{stroke-dasharray:4 2.6}
.sb-chart .h-yacht{fill:var(--anatomy-strong)}.sb-chart .h-ship{fill:var(--anatomy-card);stroke:var(--anatomy-strong);stroke-width:1.4}
.sb-chart .s{fill:none;stroke:var(--anatomy-muted);stroke-width:1.2}.sb-chart .w{fill:none;stroke:var(--anatomy-muted);stroke-width:1.2;stroke-linecap:round;stroke-linejoin:round}
.sb-chart .n{font:600 12px ui-sans-serif,system-ui,"Segoe UI",sans-serif;fill:var(--anatomy-strong);paint-order:stroke;stroke:var(--anatomy-card);stroke-width:4px;stroke-linejoin:round}
.sb-table{border-collapse:collapse;font-size:14px;line-height:1.3;font-variant-numeric:tabular-nums}
.sb-table th,.sb-table td{padding:6px 0 6px 18px;text-align:right;white-space:nowrap}.sb-table th[scope=row],.sb-table td:empty:first-child{padding-left:0;text-align:left;font-weight:400}
.sb-table thead th{font-weight:600;color:var(--anatomy-strong)}.sb-table tbody td{color:var(--anatomy-strong);font-size:16px}.sb-table tbody tr{border-top:1px solid color-mix(in srgb,var(--anatomy-muted) 30%,transparent)}
@container(min-width:900px){.sb-chart{position:absolute;right:0;top:16px;width:31%}.sb-table{position:absolute;left:0;bottom:8px}}
@container(min-width:900px){.sb-side{display:contents}}
@container(max-width:899px){.sb-side{display:flex;flex-wrap:wrap;gap:16px 40px;align-items:end;justify-content:space-between;margin:12px 0}.sb-chart{flex:1 1 280px;max-width:440px}}
.sb-note{font-size:13px;line-height:1.5;max-width:90ch;margin:0}
@media(max-width:720px){.sb-words{min-height:0}.iso-page{margin-top:12px!important}.iso-plate{padding:44px 14px 62px!important}.sb-stage{width:calc(100% + 28px);margin:0 -14px}}
`;
const panel = `<section class="sb-panel">
<div class="sb-keys"><span class="sb-sail"><svg viewBox="0 0 22 12" aria-hidden="true"><path class="sb-arrow-fill" d="M1 4H12V1L21 6L12 11V8H1Z"/></svg>Pull of the sail</span><span class="sb-keel"><svg viewBox="0 0 22 12" aria-hidden="true"><path class="sb-arrow-fill" d="M1 4H12V1L21 6L12 11V8H1Z"/></svg>Sideways push of the water on the hull and keel</span><span class="sb-drive"><svg viewBox="0 0 22 12" aria-hidden="true"><path class="sb-arrow-fill" d="M1 4H12V1L21 6L12 11V8H1Z"/></svg>What's left: forward drive</span></div>
<div class="sb-row" role="group" aria-label="Where to sail"><button data-mode="tour">Tour</button><button data-mode="upwind">Upwind</button><button data-mode="same">Both at 45°</button><button data-mode="reach">Across the wind</button><button data-mode="downwind">Downwind</button><button data-mode="into">Straight into the wind</button></div>
<div class="sb-tell"><div class="sb-words" aria-live="polite"><h1 data-say-head>Getting upwind</h1><p data-say></p></div></div>
<div class="sb-row"><label class="sb-wind" for="sb-wind">Wind <input id="sb-wind" type="range" min="6" max="20" value="12"><output data-wind>12 knots</output></label><button role="switch" data-forces aria-checked="true">Force arrows</button><button data-play>Pause</button><button data-theme-button>Dark</button></div>
<p class="sb-note">The longship is modelled on Skuldelev 5, a small Viking warship found in Denmark: 17.3 m long, 2.5 m wide, about 7.8 tonnes, with a 46 m² sail. Its upwind sailing is set to match sea trials of a replica Viking cargo ship, which got to about 60° from the wind with 5 to 10° of sideways slip. Everything else comes from simplified force models, so treat the numbers as a guide. The hatched wedge in each tank marks the directions too close to the wind for that ship to sail well. Both ships are drawn at the same scale, and everything runs at one and a half times real speed.</p>
</section>`;

const bundle = await esbuild.build({ entryPoints: [join(HERE, "live.js")], alias: { anatomy: join(HERE, "..", "..", "..", "anatomy", "kit") }, bundle: true, write: false, format: "esm",  target: "es2021", define: { DATA: JSON.stringify({ P, views, camera: glCamera(P), reach: R, kernel: fitKernel() }) }, logLevel: "warning" });
const theme = process.argv.includes("--dark") ? "dark" : "light";
let html = k.pageHtml({ title: "Yacht and Viking ship", theme, width: 1200, body: plateHtml + panel, script: bundle.outputFiles[0].text });
html = html.replace("</style></head>", () => css + "</style></head>");
html = html.replace("</title>", '</title><meta name="claude:search" content="Interactive isometric sailing simulation comparing a modern 12 metre yacht with a Viking longship in two glass tanks of rippling water under the same wind. Sail both upwind, across the wind, downwind or at 45 degrees, and compare their speed, sideways slip, tracks and ground gained.">');
if (theme === "dark") html = html.replace("<button data-theme-button>Dark", "<button data-theme-button>Light");
writeFileSync(join(HERE, theme === "dark" ? "dark.html" : "../index.html"), html);
console.log("built", Math.round(html.length / 1024), "KB", P);
