// How a pin tumbler lock works, in millimetres. x runs along the key (the key comes in from +x), y is across the
// lock (the half with y > 0 is cut away) and z is up. The plug's axis is the x axis. Everything the page draws,
// moves or says comes from here.
export const R = {
  plug: 6.5, flange: 7.1, shell: 8.5, tower: 5, top: 24.5,        // a 13 mm plug in a shell 17 mm wide and 33 mm tall
  face: 14, nose: 0.8, cut: -11.6, back: -15.6,                    // the cutaway runs from `cut` to the front face
  pin: 1.5, hole: 1.6, driver: 5.5, cap: 22,                       // 3 mm pins in 3.2 mm holes, capped at the top
  low: 3, slot: 1.1, slotLo: -5.1, slotHi: 3.6, slotEnd: -11.2,    // where a pin rests with no key, and the keyway
};
export const PINS = [9, 4.8, 0.6, -3.6, -7.8];                     // pin centres, 4.2 mm apart, front to back
export const STEP = 0.6;                                           // one cut depth is 0.6 mm deeper than the last
export const cutHeight = (code) => 7.5 - STEP * code;              // metal left under a cut, measured from the bottom of the blade
export const RIGHT = [2, 5, 1, 3, 6], WRONG = [2, 2, 1, 6, 6];     // the cuts on each key, front to back
export const BLADE = { lo: -5, full: 8, half: 1, tip: -10.8, nose: 2.4, shoulder: 14.8 };
export const keyPin = PINS.map((_, i) => R.plug - BLADE.lo - cutHeight(RIGHT[i]));   // each key pin fills the gap from its cut to the shear line
export const OUT = 26.3;                                           // how far the key travels, from touching the plug to fully in

// the top edge of the blade as corners [x, height above its bottom edge], tip to shoulder. Cuts are 1 mm flats with 45 degree sides
export function profile(codes) {
  const h = codes.map(cutHeight), pts = [[BLADE.tip, BLADE.nose]];
  const meet = (xa, ha, xb, hb) => { const x = (xb - ha + hb + xa) / 2 + 0, top = ha + (x - xa); return top <= BLADE.full ? [[x, top]] : [[xa + BLADE.full - ha, BLADE.full], [xb - BLADE.full + hb, BLADE.full]]; };
  let x0 = BLADE.tip, h0 = BLADE.nose;
  for (let i = PINS.length - 1; i >= 0; i--) {
    const a = PINS[i] - 0.5, b = PINS[i] + 0.5;
    pts.push(...meet(x0, h0, a, h[i]), [a, h[i]], [b, h[i]]);
    x0 = b; h0 = h[i];
  }
  pts.push([x0 + BLADE.full - h0, BLADE.full], [BLADE.shoulder, BLADE.full]);
  return pts;
}
export const PROFILE = { right: profile(RIGHT), wrong: profile(WRONG) };
export function heightAt(pts, x) {                                 // blade height at x; -Infinity past either end
  if (x < pts[0][0] || x > pts[pts.length - 1][0]) return -Infinity;
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, p] = pts[i - 1], [b, q] = pts[i]; return b === a ? Math.max(p, q) : p + ((q - p) * (x - a)) / (b - a); }
  return -Infinity;
}
// the pin's tip: a 1 mm flat, then a 45 degree cone out to the full 3 mm
export const tipAt = (d) => Math.max(0, Math.abs(d) - 0.5);
// how high a key pushes a pin: the lowest the tip can sit without entering the metal, anywhere across the pin
export function liftOver(pts, x, out) {
  const at = x - out; let best = R.low;
  const test = (d) => { if (d >= -R.pin && d <= R.pin) best = Math.max(best, heightAt(pts, at + d) - tipAt(d)); };
  for (const d of [-R.pin, -0.5, 0, 0.5, R.pin]) test(d);
  for (const [px] of pts) { test(px - at); }
  return best;
}
// every pin stack with the key `out` millimetres from home. off is how far the split is from the shear line
export function stacks(name, out) {
  return PINS.map((x, i) => {
    const tip = BLADE.lo + (name ? liftOver(PROFILE[name], x, out) : R.low), split = tip + keyPin[i], off = split - R.plug;
    return { x, tip, split, off, ok: Math.abs(off) < 0.06, driverTop: split + R.driver };
  });
}
// a pin across the shear line stops the plug once it has used up the play in both holes
export const PLAY = (Math.asin((2 * (R.hole - R.pin)) / R.plug) * 180) / Math.PI;   // degrees
export const TURN = 90;

// the bolt: a crank on the back of the plug, starting 45 degrees one side of upright and ending 45 the other
export const CRANK = { r: 8.5, pin: 1.2 };
export const boltAt = (deg) => CRANK.r * Math.sin(((45 - deg) * Math.PI) / 180);    // the crank pin's y
export const THROW = boltAt(0) - boltAt(TURN);                     // 12.0 mm
export const BOLT = { x0: -33, x1: -25.5, z0: 2, z1: 12, tail: -6, tip: 17 };      // tail and tip are measured from the crank pin
export const FACE = { y0: 9.4, y1: 11 }, STRIKE = { y0: 13.5, y1: 15 };            // the door's edge plate and the plate in the frame
