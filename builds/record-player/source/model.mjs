// A belt-drive record player. Millimetres and seconds; the drawing uses U units per millimetre.
export const R = {
  U: 0.55,
  platter: 145, record: 150.5, label: 50, leadIn: 146, leadOut: 60.3,      // radii
  reach: 237, mount: 222, offset: 23.5,                                    // arm: pivot to needle, pivot to spindle, headshell angle
  motor: 500,                                                              // rpm: a 12-pole synchronous motor on 50 Hz mains
  side: 22,                                                                // minutes on a side at 33 1/3
};
export const LP = 100 / 3;
// the pulley that turns the platter at `rpm`: the belt moves at one speed over both wheels
export const pulleyRadius = (rpm) => (R.platter * rpm) / R.motor;
// where the needle is after `min` minutes of music (of a side recorded at 33 1/3)
export const radiusAt = (min) => R.leadIn + (R.leadOut - R.leadIn) * Math.max(0, Math.min(1, min / R.side));
// angle at the pivot between the spindle and the needle, from the triangle pivot - spindle - needle
export const armAngle = (r) => Math.acos((R.reach ** 2 + R.mount ** 2 - r * r) / (2 * R.reach * R.mount));
export const REST = (52 * Math.PI) / 180;
// metres of groove passing the needle each second
export const grooveSpeed = (r, rpm) => (2 * Math.PI * r * rpm) / 60 / 1000;

// The groove, seen close up. Micrometres. A 90 degree V whose two walls carry the two channels.
export const V = { half: 34, tone: 1000, loud: 0.1, tip: 15, pitch: 117 };  // loud: peak sideways speed of the needle, m/s
export const amplitude = (V.loud / (2 * Math.PI * V.tone)) * 1e6;           // how far that moves it: about 16 um
export const waveLength = (speed) => (speed / V.tone) * 1e6;
// wall positions at phase p: the left channel moves one edge, the right channel the other
export function groove(p, left, right) {
  const a = amplitude * Math.sin(p), l = -V.half + a * right, h = V.half + a * left;
  return { lo: l, hi: h, mid: (l + h) / 2, deep: (h - l) / 2 };
}
