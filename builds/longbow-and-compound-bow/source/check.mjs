import * as M from "./model.mjs";
const D = Math.PI / 180;
console.log("Against measured shots (Wikipedia, English longbow): 150 lb 53.6 g 328 m | 150 lb 95.9 g 250 m | 170 lb 64 g 267 m");
for (const [lb, mass] of [[150, 0.0536], [150, 0.0959], [170, 0.064]]) { const v = M.speedAt(M.LONGBOW, lb * M.LB, 1, 0, { mass }); console.log(`  ${lb} lb ${mass * 1000} g: ${v.toFixed(1)} m/s, ${M.flight(v, 43 * D, 0.0015 * 0.06 / mass).range.toFixed(0)} m`); }
for (const [bow, list] of [[M.LONGBOW, [50, 70, 100, 120, 150]], [M.COMPOUND, [40, 50, 60, 70]]]) for (const lb of list) {
  const p = lb * M.LB, v = M.speedAt(bow, p, 1, 0), f = M.flight(v, 42 * D, bow.arrow.drag), e = M.energyTo(bow, p, 1);
  console.log(`${bow.key} ${lb} lb: holds ${(M.forceAt(bow, p, 1) / M.LB).toFixed(0)} lb, stores ${e.toFixed(0)} J (${(e / 1.35582 / lb).toFixed(2)} ft-lb per lb), ${v.toFixed(1)} m/s (${(v * 3.281).toFixed(0)} fps), ${(0.5 * bow.arrow.mass * v * v / e * 100).toFixed(0)}% reaches the arrow, flies ${f.range.toFixed(0)} m in ${f.time.toFixed(1)} s, top ${f.top.toFixed(0)} m`);
}
const same = { mass: 0.026, drag: 0.002 };
for (const b of [[M.LONGBOW, 100], [M.COMPOUND, 60]]) { const v = M.speedAt(b[0], b[1] * M.LB, 1, 0, same); console.log("same carbon arrow", b[0].key, v.toFixed(1), M.flight(v, 42 * D, same.drag).range.toFixed(0)); }
console.log([0, .1, .2, .3, .4, .6, .75, .85, .95, 1].map((s) => `${s}:${M.LONGBOW.pull(s).toFixed(2)}/${M.COMPOUND.pull(s).toFixed(2)}`).join("  "));
