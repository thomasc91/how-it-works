import { settleAt, KN, DEG } from "./model.mjs";
for (const [tws, keel] of [[8,1],[12,1],[18,1],[12,0]]) {
  console.log(`\nTWS ${tws} kn keel ${keel}\n TWA   kn   VMG  AWA  heel leeway boom  Fx   Fy  power`);
  for (const a of [0,20,30,36,40,42,45,50,60,75,90,110,125,135,146,155,165,180]) {
    const s = settleAt(a, tws * KN, keel), f = s.forces;
    console.log([a, (s.u/KN).toFixed(1), (f.vmg/KN).toFixed(1), (f.awa/DEG).toFixed(0), (s.heel/DEG).toFixed(0), (f.slip/DEG).toFixed(1), (s.boom/DEG).toFixed(0), (f.sail[0]/1000).toFixed(1), (f.sail[1]/1000).toFixed(1), s.power.toFixed(2)].map(x=>String(x).padStart(5)).join(" "));
  }
}
