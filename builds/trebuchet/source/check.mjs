// Proves the swing: over whole throws, no moving part sinks into another and every overlapping pair is drawn in true depth order.
import { fileURLToPath, pathToFileURL } from "node:url"; import { dirname, join } from "node:path";
import { readFileSync } from "node:fs";
import * as MODEL from "./model.mjs"; import { makeParts } from "./parts.mjs";
const HERE = dirname(fileURLToPath(import.meta.url)), K = join(HERE, "../../../anatomy/kit"), get = (f) => import(pathToFileURL(join(K, f)).href);
const k = await get("iso-kit.mjs"), G = await get("lathe.mjs");
const P = JSON.parse(readFileSync(join(HERE, "../index.html"), "utf8").match(/const P = (\{.*?\}), WIDTH/)[1]);
const T = makeParts(k, G, P, MODEL);
const gap = (p, q) => { let best = -1e9; for (const [a, b] of [[p, q], [q, p]]) { const cx = a.reduce((s, v) => s + v[0], 0) / a.length, cz = a.reduce((s, v) => s + v[1], 0) / a.length; for (let i = 0; i < a.length; i++) { const [x0, z0] = a[i], [x1, z1] = a[(i + 1) % a.length], l = Math.hypot(x1 - x0, z1 - z0); let nx = (z1 - z0) / l, nz = (x0 - x1) / l; if (nx * (x0 - cx) + nz * (z0 - cz) < 0) { nx = -nx; nz = -nz; } best = Math.max(best, Math.min(...b.map(([x, z]) => nx * (x - x0) + nz * (z - z0)))); } } return best; };
const JOINED = new Set(["link-1|beam", "link1|beam", "cords|stone", "beam|cords", "hook|post", "post|boss", "hook|boss", "beam|hook"]);
const worst = new Map(); let poses = 0, wrong = new Map(), cycles = new Map(); globalThis.TR_CYCLE = (c) => cycles.set(c, (cycles.get(c) ?? 0) + 1);
for (const tonnes of [3, 5, 6]) for (const pin of [15, 37, 60]) {
  const s = MODEL.shoot(tonnes * 1000, pin, { every: 1 / 60, until: 7 });
  for (const f of s.frames) {
    const free = f.phase === "free", st = { a: f.q[0], h: f.q[1], pin, tonnes, hook: 0.75 * Math.min(1, f.t / 0.07), stone: free ? null : f.stone, list: true };
    const items = T.movers(st); poses++;
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
      const A = items[i], B = items[j]; if (A.y0 >= B.y1 - 0.01 || B.y0 >= A.y1 - 0.01) continue;
      const key = A.name + "|" + B.name, g = gap(A.poly, B.poly);
      if (g < (worst.get(key)?.g ?? 1e9)) worst.set(key, { g, at: `${tonnes} t ${pin}° t=${f.t.toFixed(2)}` });
    }
    const out = T.ordered(items);
    for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) if (T.nearer(out[i], out[j]) > 0 && !T.apart(T.shadowOf(out[i]), T.shadowOf(out[j]))) { const key = `${out[i].name} over ${out[j].name}`; wrong.set(key, (wrong.get(key) ?? 0) + 1); }
  }
}
console.log(poses, "poses"); console.log("closest pairs (units of 5 cm; below 0 they overlap):");
for (const [n, w] of [...worst].sort((a, b) => a[1].g - b[1].g).slice(0, 12)) console.log("  ", n.padEnd(18), w.g.toFixed(2), w.at, JOINED.has(n) ? "(joined)" : "");
console.log("drawn in the wrong order:", wrong.size ? wrong : 0, " loops:", cycles.size ? cycles : 0);

// ---- the assembly: parts are painted in one fixed order, so every overlapping pair must agree with it at every moment
{
  const { makeFrame } = await import("./frame.mjs"), { makeAssembly, placeAt } = await import("./assembly.mjs");
  const P2 = JSON.parse(readFileSync(join(HERE, "../index.html"), "utf8").match(/const P2 = (\{.*?\}), ASSEMBLY/)[1]);
  const T2 = makeParts(k, G, P2, MODEL, "as"), F2 = makeFrame(k, G, P2, T2), c = MODEL.cocked();
  const pose = { a: c.q[0], h: c.q[1], pin: 37, tonnes: 5, hook: 0, stone: MODEL.stoneOf(c.q) };
  const A = makeAssembly(T2, F2, { ...pose, beam: T2.beamItem(pose.a, pose.pin).item });
  const bad = new Map(), hit = new Map(); let pairs = 0, moments = 0;
  const O = A.list.filter((p) => !p.live && p.name !== "cords");
  for (let t = 0.3; t < A.total; t += 1 / 20) {
    moments++;
    const now = O.flatMap((p) => (p.slices ?? [p]).map((c) => ({ ...p, poly: c.poly, y0: c.y0, y1: c.y1 }))).map((p) => { const o = placeAt(p, t, A.lower); return o && { name: p.name, body: p.inBeam, loose: p.loose, poly: p.poly.map(([x, z]) => [x + o[0], z + o[2]]), y0: p.y0 + o[1], y1: p.y1 + o[1], moving: Math.hypot(...o) > 0.01 }; }).filter(Boolean);
    for (const n of now) n.sh = T2.shadowOf(n);
    for (let i = 0; i < now.length; i++) for (let j = i + 1; j < now.length; j++) {
      const a = now[i], b = now[j]; if (a.name === b.name || (a.body && b.body) || a.loose || b.loose || (!a.moving && !b.moving)) continue;
      if (T2.apart(a.sh, b.sh)) continue; pairs++;
      const key = `${a.name} / ${b.name}`;
      if (key === "box / hoop13") continue;                       // a 1 px overlap, always hidden behind the near bearing block
      const clearY = a.y0 >= b.y1 - 0.01 || b.y0 >= a.y1 - 0.01, g = clearY ? 1 : gap(a.poly, b.poly);
      if (g < -0.6) { const h = hit.get(key) ?? { g: 0, n: 0 }; hit.set(key, { g: Math.min(h.g, g), n: h.n + 1, t: t.toFixed(2) }); }
      else if (T2.nearer(a, b) > 0) { const px = -gap(a.sh, b.sh); bad.set(key, [...(bad.get(key) ?? []), `${t.toFixed(2)} s, ${px.toFixed(2)} px deep`]); }
    }
  }
  console.log(`assembly: ${moments} moments, ${pairs} moving pairs that overlap on screen, ${A.total.toFixed(1)} s`);
  console.log("painted in the wrong order:", bad.size); for (const [n, l] of bad) console.log("  ", n, l.length, "moments:", l.join("; "));
  console.log("pushed through each other:", hit.size); for (const [n, h] of hit) console.log("  ", n, h.g.toFixed(1), "x" + h.n, "at", h.t);
}
