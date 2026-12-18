// How two bows store a pull and spend it on an arrow. Pure numbers, SI units, no drawing.
export const LB = 4.44822;      // newtons in a pound of draw weight
export const KG = 9.80665;      // newtons in a kilogram of hanging weight
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const ramp = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Draw is measured from the grip back to the string. s runs 0 (string at rest) to 1 (full draw).
export const LONGBOW = {
  key: "longbow", brace: 0.16, full: 0.76,
  pull: (s) => s * (1.09 - 0.09 * s),                        // close to a plain spring: harder all the way back
  keep: 0.94,                                                // share of the stored energy that comes back out
  limb: (peak) => 0.038 * peak / (150 * LB),                 // limb and string mass that must be thrown along with the arrow, kg
  arrow: { mass: 0.06, drag: 0.0015, name: "wooden war arrow" },
};
export const COMPOUND = {
  key: "compound", brace: 0.178, full: 0.72, letOff: 0.8,
  pull: (s) => ramp(-0.06, 0.3, s) * (1 - 0.8 * ramp(0.76, 1, s)) - ramp(-0.06, 0.3, 0) * (1 - s) ** 8, // up to the peak early, level, then the cams roll over
  keep: 0.95,
  limb: () => 0.0034,
  arrow: { mass: 0.026, drag: 0.002, name: "carbon arrow" },
};
export const stroke = (bow) => bow.full - bow.brace;
export const forceAt = (bow, peak, s) => Math.max(0, peak * bow.pull(clamp(s, 0, 1)));
export function energyTo(bow, peak, s) {
  const n = 60; let sum = 0;
  for (let i = 0; i < n; i++) sum += forceAt(bow, peak, (s * (i + 0.5)) / n);
  return (sum / n) * s * stroke(bow);
}
// Speed of the string and arrow when the string has come forward from s0 to s.
export function speedAt(bow, peak, s0, s, arrow = bow.arrow) {
  const out = bow.keep * (energyTo(bow, peak, s0) - energyTo(bow, peak, s));
  return Math.sqrt(Math.max(0, (2 * out) / (arrow.mass + bow.limb(peak))));
}
// Flight with air drag that grows with the square of speed. Returns the path sampled in time.
export function flight(speed, angle, drag, height = 2.1) {
  let x = 0, z = height, u = speed * Math.cos(angle), w = speed * Math.sin(angle), t = 0; const dt = 0.01, path = [[0, 0, z, angle]];
  while (z > 0 && t < 30) {
    const v = Math.hypot(u, w);
    u -= drag * v * u * dt; w -= (9.81 + drag * v * w) * dt; x += u * dt; z += w * dt; t += dt;
    path.push([t, x, Math.max(z, 0), Math.atan2(w, u)]);
  }
  return { path, range: x, time: t, top: Math.max(...path.map((p) => p[2])) };
}
