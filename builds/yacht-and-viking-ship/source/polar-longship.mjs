import { settleLongship, KN, DEG } from "./model.mjs";
for (const tws of [8, 12, 18]) {
  console.log(`\nTWS ${tws} kn\n TWA   kn   VMG  AWA  heel slip brace  Fx   Fy  alpha power`);
  for (const a of [0,30,42,45,50,55,60,65,70,75,90,110,130,150,165,180]) {
    const s = settleLongship(a, tws * KN), f = s.forces;
    console.log([a, (s.u/KN).toFixed(1), (f.vmg/KN).toFixed(1), (f.awa/DEG).toFixed(0), (s.heel/DEG).toFixed(0), (f.slip/DEG).toFixed(0), (s.brace/DEG).toFixed(0), (f.sail[0]/1000).toFixed(1), (f.sail[1]/1000).toFixed(1), (f.alpha/DEG).toFixed(0), s.power.toFixed(2)].map(x=>String(x).padStart(5)).join(" "));
  }
}
