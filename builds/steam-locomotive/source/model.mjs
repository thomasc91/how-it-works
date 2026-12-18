// The locomotive as numbers: one pure module that the build and the page share.
// Units are metres, bar (absolute) and seconds. The plane of the motion is (x, z):
// x forward, z up from the rail top. The near (left-hand) side of the engine is +y.

export const LOCO = {
  wheelR: 0.70, // 1.40 m (4 ft 7 in) coupled wheels
  axleZ: 0.70,
  axles: [2.1, 0, -2.4], // leading, driving (main), trailing
  main: 1,
  crank: 0.305, // half of a 610 mm (24 in) stroke
  bore: 0.457, // 18 in
  rod: 2.75, // connecting rod, crosshead pin to crankpin
  pistonRod: 1.35, // crosshead pin to piston centre
  pistonT: 0.12,
  clear: 0.025, // gap between piston and cover at each dead centre
  boilerBar: 12.07, // 175 psi gauge
  atm: 1.013,
  back: 0.35, // exhaust back pressure above atmosphere, bar
  lap: 0.028, // steam lap of the slide valve
  exLap: 0, // line and line exhaust edges
  port: 0.035, // steam port width
  // Walschaerts gear
  trunnion: [1.05, 1.10], // expansion link pivot
  linkFoot: 0.32, // eccentric rod pin below the trunnion
  ret: 0.10, // return crank throw, 90 degrees behind the main crank
  spindleZ: 1.20, // valve spindle and its crosshead
  spindleX: 3.40, // nominal x of the valve crosshead
  leverA: 0.083, // valve spindle pin to radius rod pin
  leverB: 0.767, // radius rod pin to union link pin
  dropZ: 0.38, // union link pin on the crosshead drop arm
  dropDX: -0.05,
  dieMax: 0.15, // die block travel either side of the trunnion (full gear, about 75% cutoff)
};

const L = LOCO;
export const STROKE = L.crank * 2;
export const AREA = Math.PI * (L.bore / 2) ** 2;
export const ROD_AREA = Math.PI * 0.045 ** 2;
// Cylinder bore, from the piston's travel and the clearances.
const pistonMid = L.rod + L.pistonRod; // piston centre x at mid stroke
export const BORE_X = [pistonMid - L.crank - L.pistonT / 2 - L.clear, pistonMid + L.crank + L.pistonT / 2 + L.clear];

const hypot = Math.hypot;

// Crosshead pin x for crank angle th (crankpin at (r cos th, axleZ - r sin th) about the main axle).
export function crossheadX(th) {
  const s = L.crank * Math.sin(th);
  return L.axles[L.main] + L.crank * Math.cos(th) + Math.sqrt(L.rod * L.rod - s * s);
}
export const crankpin = (axleX, th) => [axleX + L.crank * Math.cos(th), L.axleZ - L.crank * Math.sin(th)];
export const returnPin = (th) => [L.axles[L.main] + L.ret * Math.sin(th), L.axleZ + L.ret * Math.cos(th)];

const rotate = ([x, z], phi) => [x * Math.cos(phi) - z * Math.sin(phi), x * Math.sin(phi) + z * Math.cos(phi)];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];

// The radius rod's length, and the curve of the expansion link (centred on the lever pin at rest).
const M0 = [L.spindleX, L.spindleZ - L.leverA];
export const RADIUS_ROD = hypot(M0[0] - L.trunnion[0], M0[1] - L.trunnion[1]);
export const linkCurve = (rho) => [RADIUS_ROD - Math.sqrt(RADIUS_ROD * RADIUS_ROD - rho * rho), rho];
// Eccentric rod: long enough that the link hangs plumb when the return pin is at mid throw.
const footRest = [L.trunnion[0], L.trunnion[1] - L.linkFoot];
const ecc = (th) => hypot(footRest[0] - returnPin(th)[0], footRest[1] - returnPin(th)[1]);
export const ECC_ROD = (ecc(0) + ecc(Math.PI)) / 2;
const B0 = [L.spindleX, L.spindleZ - L.leverA - L.leverB];
export const UNION = hypot(B0[0] - (L.rod + L.dropDX + L.axles[L.main]), B0[1] - L.dropZ);

// Solve the gear for crank angle th and die position rho (+ forward gear, - back gear).
export function gear(th, rho, guess = {}) {
  const E = returnPin(th);
  // Link angle phi: |foot(phi) - E| = ECC_ROD. foot(phi) = trunnion + rotate((0, -linkFoot), phi).
  let phi = guess.phi ?? 0;
  for (let i = 0; i < 12; i++) {
    const f = (p) => {
      const F = add(L.trunnion, rotate([0, -L.linkFoot], p));
      return hypot(F[0] - E[0], F[1] - E[1]) - ECC_ROD;
    };
    const v = f(phi);
    const d = (f(phi + 1e-6) - v) / 1e-6;
    phi -= v / d;
    if (Math.abs(v) < 1e-10) break;
  }
  const foot = add(L.trunnion, rotate([0, -L.linkFoot], phi));
  const die = add(L.trunnion, rotate(linkCurve(rho), phi));
  const xc = crossheadX(th);
  const U = [xc + L.dropDX, L.dropZ];
  // Combination lever: top T slides at spindleZ; M (radius rod) a below, B (union link) a + b below.
  let xT = guess.xT ?? L.spindleX;
  let psi = guess.psi ?? 0;
  const res = (x, p) => {
    const dir = [Math.sin(p), -Math.cos(p)];
    const M = [x + L.leverA * dir[0], L.spindleZ + L.leverA * dir[1]];
    const B = [x + (L.leverA + L.leverB) * dir[0], L.spindleZ + (L.leverA + L.leverB) * dir[1]];
    return [hypot(M[0] - die[0], M[1] - die[1]) - RADIUS_ROD, hypot(B[0] - U[0], B[1] - U[1]) - UNION];
  };
  for (let i = 0; i < 16; i++) {
    const r = res(xT, psi);
    if (Math.abs(r[0]) + Math.abs(r[1]) < 1e-11) break;
    const h = 1e-6;
    const rx = res(xT + h, psi);
    const rp = res(xT, psi + h);
    const a = (rx[0] - r[0]) / h, b = (rp[0] - r[0]) / h, c = (rx[1] - r[1]) / h, d = (rp[1] - r[1]) / h;
    const det = a * d - b * c;
    xT -= (d * r[0] - b * r[1]) / det;
    psi -= (-c * r[0] + a * r[1]) / det;
  }
  const dir = [Math.sin(psi), -Math.cos(psi)];
  const T = [xT, L.spindleZ];
  const M = [xT + L.leverA * dir[0], L.spindleZ + L.leverA * dir[1]];
  const B = [xT + (L.leverA + L.leverB) * dir[0], L.spindleZ + (L.leverA + L.leverB) * dir[1]];
  return { th, rho, phi, psi, xT, E, foot, die, T, M, B, U, xc, crank: crankpin(L.axles[L.main], th) };
}

// The valve's centre position: x of its crosshead relative to the mid-gear mean.
let VALVE_MID = L.spindleX;
{
  let sum = 0;
  let g = {};
  for (let i = 0; i < 360; i++) {
    g = gear((i / 360) * Math.PI * 2, 0, g);
    sum += g.xT;
  }
  VALVE_MID = sum / 360;
}
export const valveMid = () => VALVE_MID;

// Port openings for valve displacement s (m). Front = the end of the cylinder nearer the buffer beam.
export function ports(s) {
  const clamp = (v) => Math.max(0, Math.min(L.port, v));
  return {
    frontIn: clamp(-s - L.lap),
    frontEx: clamp(s - L.exLap),
    rearIn: clamp(s - L.lap),
    rearEx: clamp(-s - L.exLap),
  };
}

export const pistonX = (th) => crossheadX(th) + L.pistonRod;
// Fraction of the stroke the piston has made from front dead centre (0) to back dead centre (1).
export const strokeFraction = (th) => (BORE_X[1] - L.clear - L.pistonT / 2 - pistonX(th)) / STROKE;
const CLEAR_V = 0.04 * AREA * STROKE; // steam ports and passages
export function volumes(th) {
  const xp = pistonX(th);
  return {
    front: AREA * (BORE_X[1] - (xp + L.pistonT / 2)) + CLEAR_V,
    rear: (AREA - ROD_AREA) * (xp - L.pistonT / 2 - BORE_X[0]) + CLEAR_V,
  };
}

// One steady revolution of steam in both ends, for a die position and steam chest pressure (bar abs).
// Returns per-degree samples (forward rotation; for running backwards the same cycle is read in reverse).
export const SAMPLES = 720;
export function cycle(rho, chest, dir = 1) {
  const back = L.atm + L.back;
  const n = 1.07; // wet steam expansion and compression
  const k = 0.9; // how fast a fully open port equalises, per degree
  const pts = [];
  let g = {};
  for (let i = 0; i < SAMPLES; i++) {
    g = gear((i / SAMPLES) * Math.PI * 2, rho, g);
    pts.push({ s: g.xT - VALVE_MID, v: volumes(g.th) });
  }
  let pf = chest, pr = back;
  const front = new Float64Array(SAMPLES), rear = new Float64Array(SAMPLES);
  const step = (p, vPrev, v, open, target) => {
    if (open > 0) {
      const p2 = p * (vPrev / v) ** n;
      const w = Math.min(1, (k * open) / L.port * (360 / SAMPLES) * 4);
      return p2 + (target - p2) * w;
    }
    return p * (vPrev / v) ** n;
  };
  // Walk the crank forwards (dir 1) or backwards (dir -1); `prev` is the sample the crank just left.
  const prev = (i) => (i - dir + SAMPLES) % SAMPLES;
  const order = Array.from({ length: SAMPLES }, (_, i) => (dir > 0 ? i : (SAMPLES - i) % SAMPLES));
  for (let lap = 0; lap < 4; lap++) {
    for (const i of order) {
      const a = pts[prev(i)], b = pts[i];
      const o = ports(b.s);
      pf = step(pf, a.v.front, b.v.front, o.frontIn || o.frontEx, o.frontIn ? chest : back);
      pr = step(pr, a.v.rear, b.v.rear, o.rearIn || o.rearEx, o.rearIn ? chest : back);
      pf = Math.max(0.2, Math.min(pf, Math.max(chest, back) * 1.6));
      pr = Math.max(0.2, Math.min(pr, Math.max(chest, back) * 1.6));
      if (lap === 3) {
        front[i] = pf;
        rear[i] = pr;
      }
    }
  }
  // Indicated work per revolution, both ends: sum of p dV.
  let work = 0;
  for (const i of order) {
    const j = prev(i);
    const a = pts[j], b = pts[i];
    work += ((front[i] + front[j]) / 2) * 1e5 * (b.v.front - a.v.front);
    work += ((rear[i] + rear[j]) / 2) * 1e5 * (b.v.rear - a.v.rear);
  }
  // Cutoff: piston travel when the front port's admission closes, walking on from front dead centre.
  let cutoff = 0;
  for (let n = 1; n < SAMPLES / 2; n++) {
    const i = order[n];
    const o0 = ports(pts[prev(i)].s), o1 = ports(pts[i].s);
    if (o0.frontIn > 0 && o1.frontIn === 0) {
      cutoff = strokeFraction((i / SAMPLES) * Math.PI * 2);
      break;
    }
  }
  const valve = Float64Array.from(pts, (p) => p.s);
  return { rho, chest, dir, front, rear, valve, work, cutoff, mep: work / (2 * AREA * STROKE) / 1e5 };
}

// Tractive effort at the rim from both cylinders' indicated work (N), with 85% mechanical efficiency.
export const tractive = (c) => (Math.abs(c.work) * 2 * 0.85) / (2 * Math.PI * L.wheelR);

export const kmh = (v) => v * 3.6;
