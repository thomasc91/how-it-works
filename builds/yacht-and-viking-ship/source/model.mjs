// A pure force model of a 12 m performance yacht. No DOM, no drawing.
// Axes: world x, y on the water, z up. Boat frame: x forward, y to starboard.
// Angles in radians. TWA and AWA are positive when the wind comes over the starboard side.
export const DEG = Math.PI / 180;
export const KN = 0.514444;
export const BOAT = { loa: 12, lwl: 11.4, mass: 6800, wet: 27, upwind: 96, main: 56, gennaker: 135, ce: 7.6, draft: 2.5, keel: 4.2, gm: 1.75, gmNoKeel: 1.05 };
export const WIND_FROM = -Math.PI / 2;
export const CLOSE = 42 * DEG;
export const DOWN = 146 * DEG;
export const NO_GO = 36 * DEG;
const AIR = 1.225;
const SEA = 1025;
const G = 9.81;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const ramp = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Sail lift and drag against the angle between the wind and the sail: a wing up to about 20°, a parachute beyond.
export function sailCoefficients(alpha) {
  const a = Math.abs(alpha);
  const sign = Math.sign(alpha) || 1;
  const stall = ramp(19 * DEG, 38 * DEG, a);
  const cling = Math.min(4.5 * a, 1.6) * ramp(7.5 * DEG, 14 * DEG, a);
  const cl = cling * (1 - stall) + 1.1 * Math.sin(2 * Math.min(a, Math.PI / 2)) * stall;
  const cd = (0.045 + (cling * cling) / 15) * (1 - stall) + (0.05 + 1.3 * Math.sin(a) ** 2) * stall;
  return { cl: cl * sign, cd };
}

// The sheeting angle that pulls hardest forwards for this wind angle.
export function bestSheet(awa) {
  const a = Math.abs(awa);
  let best = 11 * DEG;
  let most = -1e9;
  for (let d = 11; d <= 80; d += 1) {
    const { cl, cd } = sailCoefficients(a - d * DEG);
    const drive = cl * Math.sin(a) - cd * Math.cos(a);
    if (drive > most + 1e-4) { most = drive; best = d * DEG; }
  }
  return best;
}

export function hullDrag(u) {
  const s = Math.abs(u);
  const froude = s / Math.sqrt(G * BOAT.lwl);
  const skin = 0.5 * SEA * BOAT.wet * 0.0037 * s * s;
  const waves = BOAT.mass * G * (10 * froude ** 7) / (1 + (froude / 0.56) ** 6);
  return (skin + waves) * Math.sign(u);
}

export const start = (heading = WIND_FROM - CLOSE) => ({
  x: 0, y: 0, heading, yaw: 0, u: 2.5, v: 0, heel: 0, roll: 0, boom: 0, sheet: 12 * DEG, power: 1, gennaker: 0, keel: 1, rudder: 0, t: 0, forces: null,
});

export function apparent(s, tws) {
  const c = Math.cos(s.heading), n = Math.sin(s.heading);
  const wx = -tws * Math.cos(WIND_FROM), wy = -tws * Math.sin(WIND_FROM);
  const ax = wx * c + wy * n - s.u;
  const ay = -wx * n + wy * c - s.v;
  return { ax, ay, speed: Math.hypot(ax, ay), awa: Math.atan2(-ay, -ax) };
}

export const twaOf = (heading) => wrap(WIND_FROM - heading);

export function step(s, { target, tws, keel }, dt) {
  s.t += dt;
  s.keel += clamp(keel - s.keel, -dt * 0.6, dt * 0.6);
  const twa = twaOf(s.heading);

  // Steering: the crew aim at a heading and ease off as they reach it.
  const error = wrap(target - s.heading);
  const grip = clamp(0.45 + Math.abs(s.u) / 4, 0.45, 1);
  const want = clamp(error * 1.1, -0.42, 0.42) * grip;
  s.yaw += (want - s.yaw) * (1 - Math.exp(-dt * 2.6));
  s.heading += s.yaw * dt;
  s.rudder += (clamp(s.yaw * 1.5, -0.5, 0.5) - s.rudder) * (1 - Math.exp(-dt * 6));

  const wind = apparent(s, tws);
  const { ax, ay, speed, awa } = wind;
  const steady = Math.abs(s.yaw) < 0.2;
  const fly = Math.abs(twa) > 118 * DEG && Math.abs(wrap(target - s.heading)) < 2.2 ? 1 : 0;
  s.gennaker += clamp(fly - s.gennaker, -dt * 0.75, dt * 0.45);

  s.sheet += (bestSheet(awa) - s.sheet) * (1 - Math.exp(-dt * 1.6));
  const swing = Math.sign(awa) * s.sheet - s.boom;
  const rate = Math.abs(awa) > 1.6 ? 2.4 : 1.5;
  s.boom += clamp(swing * 3, -rate, rate) * dt;

  const area = BOAT.upwind + (BOAT.main + BOAT.gennaker - BOAT.upwind) * s.gennaker;
  const alpha = wrap(awa - s.boom);
  const { cl, cd } = sailCoefficients(clamp(alpha, -Math.PI / 2, Math.PI / 2));
  const q = 0.5 * AIR * area * speed * Math.cos(s.heel) ** 2;
  const fx = (q * (-ay * cl + ax * cd)) * s.power;
  const fy = (q * (ax * cl + ay * cd)) * s.power;
  const windage = 0.5 * AIR * 9 * speed;

  // The keel is a wing too: a few degrees of sideways slip make its lift.
  const way = Math.hypot(s.u, s.v);
  const slip = Math.atan2(s.v, Math.max(Math.abs(s.u), 0.05));
  const foil = 0.25 + (BOAT.keel - 0.25) * s.keel;
  const lift = clamp(3.7 * slip, -1.05, 1.05);
  const water = 0.5 * SEA * foil * way * way;
  const side = -water * lift * Math.cos(slip) - 0.5 * SEA * (4.5 + 5 * s.keel) * 0.9 * s.v * Math.abs(s.v);
  const induced = water * (lift * lift) / 8 * Math.sign(s.u || 1);
  const drag = hullDrag(s.u) * (1 + 0.5 * Math.abs(s.yaw)) + induced;

  s.u += ((fx + windage * ax - drag) / (BOAT.mass * 1.08) + s.yaw * s.v * 0.4) * dt;
  s.v += ((fy + windage * ay + side) / (BOAT.mass * 1.7)) * dt;

  const gm = BOAT.gmNoKeel + (BOAT.gm - BOAT.gmNoKeel) * s.keel;
  const moment = fy * Math.cos(s.heel) * (BOAT.ce + 1.3 * s.keel);
  s.roll += ((moment - BOAT.mass * G * gm * Math.sin(s.heel)) / 62000 - s.roll * 1.5) * dt;
  s.heel = clamp(s.heel + s.roll * dt, -0.7, 0.7);
  const over = Math.abs(s.heel) - 21 * DEG;
  s.power = clamp(s.power - over * dt * 1.6, 0.35, 1);

  const c = Math.cos(s.heading), n = Math.sin(s.heading);
  const vx = s.u * c - s.v * n, vy = s.u * n + s.v * c;
  s.x += vx * dt;
  s.y += vy * dt;
  s.forces = { sail: [fx, fy], keel: [0, side], drive: fx, alpha, cl, cd, awa, aws: speed, twa, steady, slip: Math.atan2(s.v, s.u), vx, vy, vmg: vx * Math.cos(WIND_FROM) + vy * Math.sin(WIND_FROM) };
  return s;
}

export function settleAt(twaDeg, tws, keel = 1, seconds = 90) {
  const s = start(WIND_FROM - twaDeg * DEG);
  s.keel = keel;
  for (let i = 0; i < seconds * 60; i++) step(s, { target: WIND_FROM - twaDeg * DEG, tws, keel }, 1 / 60);
  return s;
}

// ---------------------------------------------------------------------------------------------
// A small Viking longship (Skuldelev 5): long, narrow and shallow, with one square sail on a yard.
export const LONGSHIP = { loa: 17.3, lwl: 15.6, beam: 2.5, draft: 0.6, mass: 7800, wet: 35, sail: 46, ce: 5.4, gm: 0.95, closest: 27 * DEG };

// Wool on a yard: less lift than a modern sail, more drag, and it flaps much sooner.
export function squareSail(alpha) {
  const a = Math.abs(alpha);
  const stall = ramp(30 * DEG, 50 * DEG, a);
  const cling = Math.min(2.9 * a, 1.2) * ramp(12 * DEG, 21 * DEG, a);
  const cl = cling * (1 - stall) + 1.1 * Math.sin(2 * a) * stall;
  const cd = (0.1 + (cling * cling) / 4.2) * (1 - stall) + (0.06 + 1.25 * Math.sin(a) ** 2) * stall;
  return { cl, cd };
}
// Angle between the yard and the keel line that pulls hardest forwards; the shrouds stop it at `closest`.
export function bestYard(awa) {
  const a = Math.abs(awa);
  let best = LONGSHIP.closest, most = -1e9;
  for (let d = LONGSHIP.closest / DEG; d <= 90; d += 1) {
    const { cl, cd } = squareSail(clamp(a - d * DEG, 0, Math.PI / 2));
    const drive = cl * Math.sin(a) - cd * Math.cos(a);
    if (drive > most + 1e-4) { most = drive; best = d * DEG; }
  }
  return best;
}
export function longshipDrag(u) {
  const s = Math.abs(u), froude = s / Math.sqrt(G * LONGSHIP.lwl);
  const skin = 0.5 * SEA * LONGSHIP.wet * 0.0048 * s * s;
  const waves = LONGSHIP.mass * G * (7.5 * froude ** 7) / (1 + (froude / 0.55) ** 6);
  return (skin + waves) * Math.sign(u);
}

// brace: how far the yard is swung from square across the ship. Positive with the wind on the starboard side.
export const startLongship = (heading = WIND_FROM + 60 * DEG) => ({
  x: 0, y: 0, heading, yaw: 0, u: 1.5, v: 0, heel: 0, roll: 0, boom: 0, brace: -60 * DEG, fill: 0, power: 1, gennaker: 0, keel: 1, rudder: 0, t: 0, forces: null,
});

export function stepLongship(s, { target, tws }, dt) {
  s.t += dt;
  const twa = twaOf(s.heading);
  const error = wrap(target - s.heading);
  const grip = clamp(0.3 + Math.abs(s.u) / 4, 0.3, 1);
  s.yaw += (clamp(error * 0.8, -0.26, 0.26) * grip - s.yaw) * (1 - Math.exp(-dt * 1.4));
  s.heading += s.yaw * dt;
  s.rudder += (clamp(s.yaw * 2, -0.5, 0.5) - s.rudder) * (1 - Math.exp(-dt * 4));

  const { ax, ay, speed, awa } = apparent(s, tws);
  const want = Math.sign(awa) * (Math.PI / 2 - bestYard(awa));
  s.brace += clamp((want - s.brace) * 2, -0.55, 0.55) * dt;

  // The sail line, pointed the way the wind runs along it, and the face the wind presses on.
  let cx = -Math.sin(s.brace), cy = -Math.cos(s.brace);
  const along = (ax * cx + ay * cy) / (speed || 1);
  if (along < 0) { cx = -cx; cy = -cy; }
  let nx = Math.cos(s.brace), ny = -Math.sin(s.brace);
  const press = (ax * nx + ay * ny) / (speed || 1);
  if (press < 0) { nx = -nx; ny = -ny; }
  const alpha = Math.acos(clamp(Math.abs(along), 0, 1));
  const { cl, cd } = squareSail(alpha);
  const dx = ax / (speed || 1), dy = ay / (speed || 1);
  let lx = nx - (nx * dx + ny * dy) * dx, ly = ny - (nx * dx + ny * dy) * dy;
  const ll = Math.hypot(lx, ly) || 1; lx /= ll; ly /= ll;
  const q = 0.5 * AIR * LONGSHIP.sail * speed * speed * Math.cos(s.heel) ** 2 * s.power;
  const fx = q * (lx * cl + dx * cd), fy = q * (ly * cl + dy * cd);
  const windage = 0.5 * AIR * 11 * speed;
  s.fill += (clamp(press * 5, -1, 1) - s.fill) * (1 - Math.exp(-dt * 3));

  // A long shallow keel makes little lift, so the hull has to slip further to resist the sail.
  const way = Math.hypot(s.u, s.v), slip = Math.atan2(s.v, Math.max(Math.abs(s.u), 0.05));
  const lift = clamp(1.25 * slip, -0.5, 0.5), water = 0.5 * SEA * 7.5 * way * way;
  const side = -water * lift * Math.cos(slip) - 0.5 * SEA * 7.5 * 1.0 * s.v * Math.abs(s.v);
  const induced = water * lift * lift / 0.95 * Math.sign(s.u || 1);
  const drag = longshipDrag(s.u) * (1 + 1.2 * Math.abs(s.yaw)) + induced;
  s.u += ((fx + windage * ax - drag) / (LONGSHIP.mass * 1.06) + s.yaw * s.v * 0.4) * dt;
  s.v += ((fy + windage * ay + side) / (LONGSHIP.mass * 1.6)) * dt;

  const moment = fy * Math.cos(s.heel) * (LONGSHIP.ce + 0.3);
  s.roll += ((moment - LONGSHIP.mass * G * LONGSHIP.gm * Math.sin(s.heel)) / 42000 - s.roll * 1.3) * dt;
  s.heel = clamp(s.heel + s.roll * dt, -0.22, 0.22);
  s.power = clamp(s.power - (Math.abs(s.heel) - 9 * DEG) * dt * 1.6, 0.4, 1); // they reef before the rail goes under

  const c = Math.cos(s.heading), n = Math.sin(s.heading), vx = s.u * c - s.v * n, vy = s.u * n + s.v * c;
  s.x += vx * dt; s.y += vy * dt;
  s.forces = { sail: [fx, fy], keel: [0, side], drive: fx, alpha, press, cl, cd, awa, aws: speed, twa, slip: Math.atan2(s.v, s.u), vx, vy, lift: [lx * c - ly * n, lx * n + ly * c], vmg: vx * Math.cos(WIND_FROM) + vy * Math.sin(WIND_FROM) };
  return s;
}
export function settleLongship(twaDeg, tws, seconds = 120) {
  const s = startLongship(WIND_FROM - twaDeg * DEG);
  s.brace = 55 * DEG;
  for (let i = 0; i < seconds * 60; i++) stepLongship(s, { target: WIND_FROM - twaDeg * DEG, tws }, 1 / 60);
  return s;
}
export const SHIP_CLOSE = 62 * DEG; // sea trials of replicas: about 60 degrees off the wind, plus 5 to 10 of slip
export const SHIP_DOWN = 172 * DEG;
