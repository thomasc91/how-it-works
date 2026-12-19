// node check.mjs  ->  the grammar has no dead ends, the chances add up, the wheel is fair, and every sentence fits its rail.
import * as M from "./model.mjs";
import { tileWidth, GAP, RAIL } from "./size.mjs";
let bad = 0; const no = (t) => { bad++; console.log("PROBLEM", t); };
for (const [k, list] of Object.entries(M.PLACES)) for (const [w, , to] of list) if (to !== null && !M.PLACES[to]) no(`${k}/${w} leads nowhere (${to})`);
for (const k of Object.keys(M.PLACES)) for (const t of [0, 0.1, 0.7, 1, 2]) { const s = M.chances(k, t).reduce((a, b) => a + b, 0); if (Math.abs(s - 1) > 1e-9) no(`${k} at ${t} adds to ${s}`); }
const p = M.chances("cat", 1), n = 400000, hits = p.map(() => 0); for (let i = 0; i < n; i++) hits[M.sliceAt(p, Math.random())]++;
const worst = Math.max(...hits.map((h, i) => Math.abs(h / n - p[i]))); if (worst > 0.004) no(`the wheel is off by ${worst}`);
let widest = 0, text = "", count = 0; const tails = new Set();
const walk = (words, place) => { if (place === null) { count++; const w = words.reduce((a, x) => a + tileWidth(x) + GAP, -GAP); if (w > widest) { widest = w; text = words.join(" "); } return; } if (words.length > 16) return no("a sentence that never ends: " + words.join(" ")); for (const [w, , to] of M.PLACES[place]) walk([...words, w], to); };
for (const s of Object.keys(M.STARTS)) walk(M.STARTS[s], s);
if (widest > RAIL.x1 - RAIL.x0) no(`"${text}" is ${widest.toFixed(0)} wide and the rail is ${RAIL.x1 - RAIL.x0}`);
console.log(`${count} sentences, longest ${widest.toFixed(0)} of ${RAIL.x1 - RAIL.x0} units: "${text}"`);
console.log("first word at temperature 1:", M.PLACES.cat.map((c, i) => `${c[0]} ${(p[i] * 100).toFixed(1)}%`).join(", "));
console.log(`wheel fairness over ${n} spins: worst slice off by ${(worst * 100).toFixed(2)} points`); console.log("problems:", bad); process.exit(bad ? 1 : 0);
