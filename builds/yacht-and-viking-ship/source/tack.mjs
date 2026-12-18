// Beats the longship upwind for two minutes a tack length at a time and reports the real gain.
import { startLongship, stepLongship, KN, DEG, WIND_FROM, SHIP_CLOSE, twaOf, clamp, wrap } from "./model.mjs";
export function beat(tws, legTime, extra, lo, hi, seconds = 240, log = false) {
  const s = startLongship(); let side = -1, leg = 0; s.brace = -60 * DEG;
  for (let i = 0; i < 60 * 40; i++) stepLongship(s, { target: WIND_FROM + SHIP_CLOSE, tws: tws * KN }, 1 / 60);
  const y0 = s.y, out = [];
  for (let i = 0; i < 60 * seconds; i++) {
    const weak = extra * DEG * clamp((hi - s.u / KN) / (hi - lo), 0, 1), target = wrap(WIND_FROM - side * (SHIP_CLOSE + weak));
    stepLongship(s, { target, tws: tws * KN }, 1 / 60); leg += 1 / 60;
    if (Math.abs(wrap(target - s.heading)) > 0.2) leg = Math.min(leg, 3);
    if (leg > legTime) { side = -side; leg = 0; }
    if (log && i % 180 === 0 && i < 60 * 75) out.push(`${i / 60}s ${(twaOf(s.heading) / DEG).toFixed(0)}° ${(s.u / KN).toFixed(1)}kn v${(s.v / KN).toFixed(1)} br${(s.brace / DEG).toFixed(0)} a${(s.forces.alpha / DEG).toFixed(0)} Fx${(s.forces.sail[0] / 1000).toFixed(1)} Fy${(s.forces.sail[1] / 1000).toFixed(1)}`);
  }
  if (log) console.log(out.join("\n"));
  return ((y0 - s.y) / seconds / KN).toFixed(2);
}
if (process.argv[2] === "log") beat(12, 24, 15, 1.5, 3.1, 240, true);
for (const [leg, extra, lo, hi] of [[24,15,1.5,3.1],[40,15,1.5,3.1],[40,25,1.5,3.1],[40,25,2,3.6],[50,30,2,3.6]]) console.log(leg, extra, lo, hi, "made good kn at 8/12/18:", beat(8,leg,extra,lo,hi), beat(12,leg,extra,lo,hi), beat(18,leg,extra,lo,hi));
